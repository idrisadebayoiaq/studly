import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type Purpose = "profile" | "banner" | "post" | "chat" | "status" | "community" | "academic" | "other" | "sound";
type MediaType = "image" | "video" | "audio";

type CloudinaryConfig = { cloudName: string; apiKey: string; apiSecret: string };

function cleanSecret(value: string) {
  return value
    .trim()
    .replace(/^['"]+|['"]+$/g, "")
    .replace(/^<|>$/g, "")
    .replace(/[<>]/g, "")
    .trim();
}

/** Parse Cloudinary env; return null if missing/malformed so we can fall back. */
function parseCloudinaryConfig(): CloudinaryConfig | null {
  const cloudName = Deno.env.get("CLOUDINARY_CLOUD_NAME");
  const apiKey = Deno.env.get("CLOUDINARY_API_KEY");
  const apiSecret = Deno.env.get("CLOUDINARY_API_SECRET");
  if (cloudName?.trim() && apiKey?.trim() && apiSecret?.trim()) {
    return {
      cloudName: cleanSecret(cloudName),
      apiKey: cleanSecret(apiKey),
      apiSecret: cleanSecret(apiSecret),
    };
  }

  const url = Deno.env.get("CLOUDINARY_URL");
  if (!url?.trim()) return null;

  let cleaned = cleanSecret(url);
  try {
    cleaned = decodeURIComponent(cleaned);
  } catch {
    // keep cleaned as-is
  }
  cleaned = cleaned.replace(/^CLOUDINARY_URL\s*=\s*/i, "").trim();

  // cloudinary://API_KEY:API_SECRET@CLOUD_NAME (scheme optional)
  const match = cleaned.match(/^(?:cloudinary:\/\/)?([^:\s]+):([^@\s]+)@([A-Za-z0-9_-]+)\s*$/i);
  if (!match) return null;

  return {
    apiKey: match[1],
    apiSecret: match[2],
    cloudName: match[3].replace(/\/+$/, ""),
  };
}

function mediaSignSecret() {
  return (
    Deno.env.get("MEDIA_UPLOAD_SECRET")?.trim() ||
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.trim() ||
    Deno.env.get("CLOUDINARY_API_SECRET")?.trim() ||
    ""
  );
}

async function sha1Hex(message: string) {
  const data = new TextEncoder().encode(message);
  const hash = await crypto.subtle.digest("SHA-1", data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function folderFor(purpose: Purpose, userId: string, conversationId?: string | null) {
  switch (purpose) {
    case "profile":
      return `studly/users/${userId}/profile`;
    case "banner":
      return `studly/users/${userId}/banner`;
    case "post":
      return `studly/posts/${userId}`;
    case "community":
      return `studly/communities/${userId}`;
    case "chat":
      if (!conversationId) throw new Error("conversation_id required for chat uploads");
      return `studly/chats/${conversationId}`;
    case "status":
      return `studly/status/${userId}`;
    case "academic":
      return `studly/academic/${userId}`;
    default:
      return `studly/users/${userId}/other`;
  }
}

Deno.serve(async (req) => {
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

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabase = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const purpose = body.purpose as Purpose;
    const mediaType = (body.media_type as MediaType) || "image";
    const conversationId = (body.conversation_id as string | null) ?? null;
    const fileSize = Number(body.file_size ?? 0);

    const allowedPurposes: Purpose[] = ["profile", "banner", "post", "chat", "status", "community", "academic", "other", "sound"];
    if (!allowedPurposes.includes(purpose)) {
      return new Response(JSON.stringify({ error: "Invalid purpose" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const cloudinaryMediaType = mediaType === "image" ? "image" : "video";
    if (!["image", "video", "audio"].includes(mediaType)) {
      return new Response(JSON.stringify({ error: "Invalid media_type" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (purpose === "chat" && conversationId) {
      const { data: member } = await supabase
        .from("conversation_members")
        .select("user_id")
        .eq("conversation_id", conversationId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (!member) {
        return new Response(JSON.stringify({ error: "Not a conversation member" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    if (fileSize > 0) {
      const { error: quotaError } = await supabase.rpc("assert_storage_quota", {
        p_additional: fileSize,
      });
      if (quotaError) {
        return new Response(JSON.stringify({ error: quotaError.message || "Storage quota exceeded" }), {
          status: 413,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const folder = folderFor(purpose, user.id, conversationId);
    const publicId = `${purpose}_${timestamp}_${crypto.randomUUID().slice(0, 8)}`;
    const params: Record<string, string | number> = {
      timestamp,
      folder,
      public_id: publicId,
    };
    const toSign = Object.keys(params)
      .sort()
      .map((k) => `${k}=${params[k]}`)
      .join("&");

    const cloudinary = parseCloudinaryConfig();
    if (cloudinary) {
      const signature = await sha1Hex(`${toSign}${cloudinary.apiSecret}`);
      return new Response(
        JSON.stringify({
          cloud_name: cloudinary.cloudName,
          api_key: cloudinary.apiKey,
          timestamp,
          signature,
          folder,
          public_id: publicId,
          resource_type: cloudinaryMediaType,
          upload_url: `https://api.cloudinary.com/v1_1/${cloudinary.cloudName}/${
            cloudinaryMediaType
          }/upload`,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fallback: Cloudinary secret missing/malformed — signed upload via media-upload Edge Function
    const signSecret = mediaSignSecret();
    if (!signSecret) {
      return new Response(
        JSON.stringify({
          error:
            "Cloudinary is not configured. Set CLOUDINARY_URL (or CLOUDINARY_CLOUD_NAME + API_KEY + API_SECRET) as Edge Function secrets.",
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const signature = await sha1Hex(`${toSign}${signSecret}`);
    // anon key is already public in the app; required so the gateway accepts the upload POST
    const uploadUrl = `${supabaseUrl}/functions/v1/media-upload?apikey=${encodeURIComponent(anonKey)}`;

    return new Response(
      JSON.stringify({
        cloud_name: "studly-supabase",
        api_key: "supabase-fallback",
        timestamp,
        signature,
        folder,
        public_id: publicId,
        resource_type: cloudinaryMediaType,
        upload_url: uploadUrl,
        purpose,
        user_id: user.id,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    const message = e instanceof Error ? e.message : "Signature failed";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
