import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type Payload = {
  event: "repost" | "like" | "like_on_repost" | "comment";
  post_id: string;
  actor_id?: string;
  actor_name?: string;
  repost_id?: string;
  post_owner_id?: string;
  comment_id?: string;
};

async function sendPush(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  title: string,
  body: string,
  data: Record<string, string>
) {
  await supabase.functions.invoke("send-push", {
    body: { user_id: userId, title, body, data },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: authData } = await userClient.auth.getUser();
    const actorId = authData.user?.id;
    if (!actorId) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const payload = (await req.json()) as Payload;
    const actorName =
      payload.actor_name ??
      authData.user?.user_metadata?.display_name ??
      "Someone";

    if (payload.event === "repost" && payload.post_owner_id && payload.repost_id) {
      if (payload.post_owner_id !== actorId) {
        await sendPush(supabase, payload.post_owner_id, "Post reposted", `${actorName} reposted your post`, {
          type: "social",
          action: "repost",
          post_id: payload.post_id,
          repost_id: payload.repost_id,
          actor_id: actorId,
        });
      }

      const [{ data: followers }, { data: friends }] = await Promise.all([
        supabase.from("follows").select("follower_id").eq("following_id", actorId),
        supabase
          .from("friendships")
          .select("user_a, user_b")
          .or(`user_a.eq.${actorId},user_b.eq.${actorId}`),
      ]);

      const friendIds = (friends ?? []).map((f) => (f.user_a === actorId ? f.user_b : f.user_a));
      const recipientSet = new Set([
        ...(followers ?? []).map((f) => f.follower_id),
        ...friendIds,
      ]);
      recipientSet.delete(actorId);
      recipientSet.delete(payload.post_owner_id);

      for (const uid of recipientSet) {
        const { data: prefs } = await supabase
          .from("notification_preferences")
          .select("reposts_enabled")
          .eq("user_id", uid)
          .maybeSingle();
        if (prefs?.reposts_enabled === false) continue;

        await sendPush(supabase, uid, "New repost", `${actorName} reposted a post`, {
          type: "social",
          action: "repost_feed",
          post_id: payload.post_id,
          repost_id: payload.repost_id,
          actor_id: actorId,
        });
      }
    }

    if (payload.event === "like" && payload.post_owner_id) {
      if (payload.post_owner_id !== actorId) {
        await sendPush(supabase, payload.post_owner_id, "New like", `${actorName} liked your post`, {
          type: "social",
          action: "like",
          post_id: payload.post_id,
          actor_id: actorId,
        });
      }

      const { data: reposts } = await supabase
        .from("post_reposts")
        .select("user_id")
        .eq("post_id", payload.post_id)
        .neq("user_id", actorId);

      for (const r of reposts ?? []) {
        if (r.user_id === payload.post_owner_id) continue;
        const [userA, userB] =
          actorId < r.user_id ? [actorId, r.user_id] : [r.user_id, actorId];
        const { data: rel } = await supabase
          .from("friendships")
          .select("id")
          .eq("user_a", userA)
          .eq("user_b", userB)
          .maybeSingle();
        const { data: follows } = await supabase
          .from("follows")
          .select("id")
          .eq("follower_id", actorId)
          .eq("following_id", r.user_id)
          .maybeSingle();

        if (!rel && !follows) continue;

        const { data: prefs } = await supabase
          .from("notification_preferences")
          .select("likes_on_reposts_enabled")
          .eq("user_id", r.user_id)
          .maybeSingle();
        if (prefs?.likes_on_reposts_enabled === false) continue;

        await sendPush(
          supabase,
          r.user_id,
          "Like on repost",
          `${actorName} liked a post you reposted`,
          {
            type: "social",
            action: "like_on_repost",
            post_id: payload.post_id,
            actor_id: actorId,
          }
        );
      }
    }

    if (payload.event === "comment" && payload.post_owner_id) {
      if (payload.post_owner_id !== actorId) {
        await sendPush(supabase, payload.post_owner_id, "New comment", `${actorName} commented on your post`, {
          type: "social",
          action: "comment",
          post_id: payload.post_id,
          comment_id: payload.comment_id ?? "",
          actor_id: actorId,
        });
      }
    }

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
