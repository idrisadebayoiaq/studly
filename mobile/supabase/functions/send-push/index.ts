import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function getFcmAccessToken(serviceAccount: {
  client_email: string;
  private_key: string;
}): Promise<string> {
  const header = btoa(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const now = Math.floor(Date.now() / 1000);
  const claim = btoa(
    JSON.stringify({
      iss: serviceAccount.client_email,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    })
  );

  const encoder = new TextEncoder();
  const keyData = serviceAccount.private_key.replace(/\\n/g, "\n");
  const pemContents = keyData
    .replace("-----BEGIN PRIVATE KEY-----", "")
    .replace("-----END PRIVATE KEY-----", "")
    .replace(/\s/g, "");
  const binaryKey = Uint8Array.from(atob(pemContents), (c) => c.charCodeAt(0));

  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    binaryKey,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const unsigned = `${header}.${claim}`;
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    encoder.encode(unsigned)
  );
  const sig = btoa(String.fromCharCode(...new Uint8Array(signature)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  const jwt = `${unsigned}.${sig}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });

  const json = await res.json();
  if (!json.access_token) throw new Error("Failed to get FCM access token");
  return json.access_token;
}

async function sendFcm(
  token: string,
  title: string,
  body: string,
  data: Record<string, string>,
  projectId: string,
  accessToken: string
) {
  const res = await fetch(
    `https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: {
          token,
          notification: { title, body },
          data,
          android: { priority: "HIGH", notification: { channel_id: "default" } },
        },
      }),
    }
  );
  return res.ok;
}

async function sendExpo(messages: unknown[]) {
  const res = await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(messages),
  });
  return res.json();
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const token = authHeader?.replace(/^Bearer\s+/i, "").trim();
    const isServiceCall = Boolean(token && token === serviceRoleKey);

    if (!token) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let callerId: string | null = null;
    if (!isServiceCall) {
      const callerClient = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_ANON_KEY")!,
        { global: { headers: { Authorization: authHeader! } } }
      );
      const {
        data: { user },
        error: authError,
      } = await callerClient.auth.getUser();
      if (authError || !user) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      callerId = user.id;
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      serviceRoleKey
    );

    const { user_id, title, body, data = {} } = await req.json();

    if (!user_id || !title || !body) {
      return new Response(JSON.stringify({ error: "Missing fields" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // User sessions may notify themselves. Cross-user delivery is allowed only for
    // trusted service-role callers, or for chat members of the same conversation.
    if (!isServiceCall && user_id !== callerId) {
      const payload = data as Record<string, unknown>;
      const conversationId =
        typeof payload.conversation_id === "string" ? payload.conversation_id : null;
      const isChatDelivery =
        (typeof payload.type === "string" ? payload.type : "") === "chat" &&
        Boolean(conversationId);

      if (!isChatDelivery || !callerId) {
        return new Response(JSON.stringify({ error: "Forbidden" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const [{ data: callerMember }, { data: recipientMember }] = await Promise.all([
        supabase
          .from("conversation_members")
          .select("user_id")
          .eq("conversation_id", conversationId)
          .eq("user_id", callerId)
          .maybeSingle(),
        supabase
          .from("conversation_members")
          .select("user_id")
          .eq("conversation_id", conversationId)
          .eq("user_id", user_id)
          .maybeSingle(),
      ]);

      if (!callerMember || !recipientMember) {
        return new Response(JSON.stringify({ error: "Forbidden" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const rawType = (data as Record<string, string>).type ?? "general";
    const action = (data as Record<string, string>).action ?? "";
    const isPrivate =
      rawType.startsWith("private") ||
      (data as Record<string, unknown>).private === true ||
      (data as Record<string, unknown>).sensitive === true;
    const notifType = isPrivate ? (rawType.startsWith("private") ? rawType : "private") : rawType;
    const safeTitle = isPrivate ? "Private area" : title;
    const safeBody = isPrivate ? "Open the app to continue" : body;
    const safeData = isPrivate
      ? { type: notifType, private: "true", sensitive: "true" }
      : (data as Record<string, unknown>);

    const { data: prefs } = await supabase
      .from("notification_preferences")
      .select("push_enabled, reposts_enabled, likes_on_reposts_enabled, chat_receipts_enabled, status_enabled")
      .eq("user_id", user_id)
      .maybeSingle();

    if (prefs && prefs.push_enabled === false) {
      return new Response(JSON.stringify({ skipped: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "repost" || action === "repost_feed") {
      if (prefs?.reposts_enabled === false) {
        return new Response(JSON.stringify({ skipped: true, reason: "reposts_disabled" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }
    if (action === "like_on_repost" && prefs?.likes_on_reposts_enabled === false) {
      return new Response(JSON.stringify({ skipped: true, reason: "likes_on_reposts_disabled" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (notifType === "status" && prefs?.status_enabled === false) {
      return new Response(JSON.stringify({ skipped: true, reason: "status_disabled" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    // Welcome is once-per-user: skip if already sent (or already have a welcome notification).
    if (notifType === "welcome") {
      const { data: profile } = await supabase
        .from("profiles")
        .select("welcome_sent_at")
        .eq("id", user_id)
        .maybeSingle();
      if (profile?.welcome_sent_at) {
        return new Response(JSON.stringify({ skipped: true, reason: "welcome_already_sent" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const { count } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user_id)
        .eq("type", "welcome");
      if ((count ?? 0) > 0) {
        await supabase
          .from("profiles")
          .update({ welcome_sent_at: new Date().toISOString() })
          .eq("id", user_id);
        return new Response(JSON.stringify({ skipped: true, reason: "welcome_exists" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    await supabase.from("notifications").insert({
      user_id,
      type: notifType,
      title: safeTitle,
      body: safeBody,
      data: safeData,
    });

    if (notifType === "welcome") {
      await supabase
        .from("profiles")
        .update({ welcome_sent_at: new Date().toISOString() })
        .eq("id", user_id);
    }
    const { data: tokens } = await supabase
      .from("push_tokens")
      .select("token, token_type")
      .eq("user_id", user_id);

    if (!tokens?.length) {
      return new Response(JSON.stringify({ sent: 0 }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const expoTokens = tokens.filter((t) => t.token_type === "expo");
    const fcmTokens = tokens.filter((t) => t.token_type === "fcm");

    let sent = 0;
    const stringData = Object.fromEntries(
      Object.entries(safeData).map(([k, v]) => [k, String(v)])
    );

    if (expoTokens.length) {
      const messages = expoTokens.map((t) => ({
        to: t.token,
        sound: isPrivate ? undefined : "default",
        title: safeTitle,
        body: safeBody,
        data: stringData,
        channelId: isPrivate ? "private" : "default",
      }));
      await sendExpo(messages);
      sent += expoTokens.length;
    }

    const saJson = Deno.env.get("FIREBASE_SERVICE_ACCOUNT_JSON");
    if (fcmTokens.length && saJson) {
      const sa = JSON.parse(saJson);
      const accessToken = await getFcmAccessToken(sa);
      for (const t of fcmTokens) {
        const ok = await sendFcm(t.token, safeTitle, safeBody, stringData, sa.project_id, accessToken);
        if (ok) sent++;
      }
    }

    return new Response(JSON.stringify({ sent }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
