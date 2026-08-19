import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function cleanSecret(value: string) {
  return value
    .trim()
    .replace(/^['"]+|['"]+$/g, "")
    .replace(/^<|>$/g, "")
    .replace(/[<>]/g, "")
    .trim();
}

function parseCloudinaryConfig() {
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
    // ignore
  }
  cleaned = cleaned.replace(/^CLOUDINARY_URL\s*=\s*/i, "").trim();
  const match = cleaned.match(/^(?:cloudinary:\/\/)?([^:\s]+):([^@\s]+)@([A-Za-z0-9_-]+)\s*$/i);
  if (!match) return null;
  return { apiKey: match[1], apiSecret: match[2], cloudName: match[3].replace(/\/+$/, "") };
}

async function sha1Hex(message: string) {
  const data = new TextEncoder().encode(message);
  const hash = await crypto.subtle.digest("SHA-1", data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function bucketForPurpose(purpose: string | null | undefined) {
  switch (purpose) {
    case "profile":
      return "avatars";
    case "banner":
      return "banners";
    case "post":
      return "post-media";
    case "chat":
      return "chat-media";
    case "status":
      return "status-media";
    case "community":
      return "community-media";
    default:
      return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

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
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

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
    const mediaAssetId = body.media_asset_id as string | undefined;
    if (!mediaAssetId) {
      return new Response(JSON.stringify({ error: "media_asset_id required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let resolvedPublicId: string | undefined;
    let resourceType = "image";
    let asset:
      | {
          id: string;
          user_id: string;
          cloudinary_public_id: string | null;
          provider: string;
          media_type: string;
          bucket: string | null;
          storage_path: string | null;
          purpose: string | null;
          secure_url: string | null;
        }
      | null = null;

    const { data, error } = await supabase
      .from("media_assets")
      .select("id, user_id, cloudinary_public_id, provider, media_type, bucket, storage_path, purpose, secure_url")
      .eq("id", mediaAssetId)
      .single();
    if (error || !data || data.user_id !== user.id) {
      return new Response(JSON.stringify({ error: "Not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    asset = data;
    resolvedPublicId = data.cloudinary_public_id ?? undefined;
    resourceType = data.media_type === "image" ? "image" : "video";

    // Supabase-fallback assets (or explicit supabase provider)
    const looksLikeSupabase =
      asset?.provider === "supabase" ||
      Boolean(asset?.storage_path) ||
      Boolean(asset?.secure_url?.includes(".supabase.co/storage/")) ||
      Boolean(resolvedPublicId?.includes("studly/") && !resolvedPublicId.includes("res.cloudinary"));

    if (looksLikeSupabase) {
      const admin = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
      );
      const bucket = asset?.bucket || bucketForPurpose(asset?.purpose) || "post-media";
      let path = asset?.storage_path;
      if (!path && resolvedPublicId) {
        // public_id shape from media-upload: `${folder}/${publicId}` — storage path is owner/publicId.ext
        const leaf = resolvedPublicId.split("/").pop();
        if (leaf && asset?.user_id) {
          // best-effort: try common extensions
          for (const ext of ["jpg", "jpeg", "png", "webp", "gif", "mp4", "mov", "webm", "bin"]) {
            const candidate = `${asset.user_id}/${leaf}.${ext}`;
            const { data: listed } = await admin.storage.from(bucket).list(asset.user_id, {
              search: `${leaf}.${ext}`,
            });
            if (listed?.some((f) => f.name === `${leaf}.${ext}`)) {
              path = candidate;
              break;
            }
          }
        }
      }
      if (path) {
        await admin.storage.from(bucket).remove([path]);
      }
      await supabase
        .from("media_assets")
        .update({ status: "deleted", updated_at: new Date().toISOString() })
        .eq("id", mediaAssetId)
        .eq("user_id", user.id);
      return new Response(JSON.stringify({ ok: true, result: "deleted" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!resolvedPublicId) {
      return new Response(JSON.stringify({ error: "public_id required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const cloudinary = parseCloudinaryConfig();
    if (!cloudinary) {
      // Nothing to destroy remotely; still mark DB row deleted
      await supabase
        .from("media_assets")
        .update({ status: "deleted", updated_at: new Date().toISOString() })
        .eq("id", mediaAssetId)
        .eq("user_id", user.id);
      return new Response(JSON.stringify({ ok: true, result: "skipped_no_cloudinary" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const toSign = `public_id=${resolvedPublicId}&timestamp=${timestamp}${cloudinary.apiSecret}`;
    const signature = await sha1Hex(toSign);

    const form = new URLSearchParams({
      public_id: resolvedPublicId,
      timestamp: String(timestamp),
      api_key: cloudinary.apiKey,
      signature,
    });

    const destroyRes = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudinary.cloudName}/${resourceType}/destroy`,
      { method: "POST", body: form }
    );
    const destroyJson = await destroyRes.json();

    await supabase
      .from("media_assets")
      .update({ status: "deleted", updated_at: new Date().toISOString() })
      .eq("id", mediaAssetId)
      .eq("user_id", user.id);

    return new Response(JSON.stringify({ ok: true, result: destroyJson.result ?? destroyJson }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Destroy failed";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
