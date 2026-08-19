import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type CloudinaryConfig = { cloudName: string; apiKey: string; apiSecret: string };

function cleanSecret(value: string) {
  return value.trim().replace(/^['"]+|['"]+$/g, "").replace(/^<|>$/g, "").replace(/[<>]/g, "").trim();
}

function parseCloudinaryConfig(): CloudinaryConfig | null {
  const cloudName = Deno.env.get("CLOUDINARY_CLOUD_NAME");
  const apiKey = Deno.env.get("CLOUDINARY_API_KEY");
  const apiSecret = Deno.env.get("CLOUDINARY_API_SECRET");
  if (cloudName?.trim() && apiKey?.trim() && apiSecret?.trim()) {
    return { cloudName: cleanSecret(cloudName), apiKey: cleanSecret(apiKey), apiSecret: cleanSecret(apiSecret) };
  }
  const url = Deno.env.get("CLOUDINARY_URL");
  if (!url?.trim()) return null;
  let cleaned = cleanSecret(url);
  try {
    cleaned = decodeURIComponent(cleaned);
  } catch {
    /* keep */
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

function publicIdFromUrl(url: string) {
  const marker = "/upload/";
  const idx = url.indexOf(marker);
  if (idx < 0) return null;
  let rest = url.slice(idx + marker.length);
  rest = rest.replace(/^v\d+\//, "");
  rest = rest.replace(/^[^/]+\/[^/]+\//, ""); // strip transforms if any
  const dot = rest.lastIndexOf(".");
  return dot > 0 ? rest.slice(0, dot) : rest;
}

function msToSec(ms: number) {
  return (ms / 1000).toFixed(2);
}

function buildTransformation(opts: {
  basePublicId: string;
  baseType: "image" | "video";
  soundPublicId: string;
  trimStartMs: number;
  trimEndMs: number | null;
  soundVolume: number;
  originalVolume: number;
  durationMs: number;
}) {
  const start = msToSec(opts.trimStartMs);
  const durationSec = opts.trimEndMs
    ? msToSec(Math.max(opts.trimEndMs - opts.trimStartMs, 1000))
    : msToSec(Math.max(opts.durationMs, 3000));

  const parts: string[] = [];

  if (opts.baseType === "image") {
    parts.push(`du_${durationSec}`, "c_limit,w_1080,h_1920,q_auto,f_mp4");
  } else if (opts.originalVolume <= 0.01) {
    parts.push("e_volume:-100");
  } else {
    const vol = Math.round(opts.originalVolume * 100);
    parts.push(`e_volume:${vol}`);
  }

  const soundVol = Math.max(0, Math.min(100, Math.round(opts.soundVolume * 100)));
  parts.push(
    `l_audio:${opts.soundPublicId.replace(/\//g, ":")}/fl_layer_apply,so_${start},du_${durationSec},e_volume:${soundVol}`
  );

  return parts.join("/");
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

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
    const admin = createClient(supabaseUrl, serviceKey);

    const {
      data: { user },
    } = await userClient.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { post_id: postId } = await req.json();
    if (!postId) {
      return new Response(JSON.stringify({ error: "post_id required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const cloudinary = parseCloudinaryConfig();
    if (!cloudinary) {
      return new Response(JSON.stringify({ error: "Cloudinary not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: post, error: postErr } = await admin
      .from("posts")
      .select("id, user_id, processing_status")
      .eq("id", postId)
      .single();
    if (postErr || !post) throw new Error("Post not found");
    if (post.user_id !== user.id) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    await admin.from("posts").update({ processing_status: "processing", processing_error: null }).eq("id", postId);

    const { data: mediaRows } = await admin
      .from("post_media")
      .select("id, media_url, media_type, media_asset_id")
      .eq("post_id", postId)
      .order("created_at", { ascending: true })
      .limit(1);

    const media = mediaRows?.[0];
    if (!media) throw new Error("No media on post");

    const { data: binding } = await admin
      .from("post_sounds")
      .select("*, sounds(*, media_assets(cloudinary_public_id, secure_url, duration))")
      .eq("post_id", postId)
      .maybeSingle();

    if (!binding) {
      await admin.from("posts").update({ processing_status: "ready" }).eq("id", postId);
      return new Response(JSON.stringify({ status: "ready" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const soundAsset = binding.sounds?.media_assets;
    const soundPublicId = soundAsset?.cloudinary_public_id ?? publicIdFromUrl(soundAsset?.secure_url ?? "");
    const basePublicId = publicIdFromUrl(media.media_url);
    if (!soundPublicId || !basePublicId) throw new Error("Missing Cloudinary public IDs");

    const durationMs =
      binding.trim_end_ms != null
        ? binding.trim_end_ms - binding.trim_start_ms
        : (binding.sounds?.duration_ms ?? 15000);

    const transformation = buildTransformation({
      basePublicId,
      baseType: media.media_type === "video" ? "video" : "image",
      soundPublicId,
      trimStartMs: binding.trim_start_ms ?? 0,
      trimEndMs: binding.trim_end_ms,
      soundVolume: Number(binding.sound_volume ?? 1),
      originalVolume: Number(binding.original_volume ?? 0),
      durationMs,
    });

    const resourceType = media.media_type === "video" ? "video" : "image";
    const timestamp = Math.floor(Date.now() / 1000);
    const eager = transformation;
    const params: Record<string, string | number> = {
      timestamp,
      public_id: `${basePublicId}_composed_${postId.slice(0, 8)}`,
      eager,
      eager_async: "false",
    };

    const toSign = Object.keys(params)
      .sort()
      .map((k) => `${k}=${params[k]}`)
      .join("&");
    const signature = await sha1Hex(`${toSign}${cloudinary.apiSecret}`);

    const form = new FormData();
    form.append("file", `https://res.cloudinary.com/${cloudinary.cloudName}/${resourceType}/upload/${basePublicId}`);
    form.append("api_key", cloudinary.apiKey);
    form.append("timestamp", String(timestamp));
    form.append("signature", signature);
    form.append("public_id", String(params.public_id));
    form.append("eager", eager);
    form.append("eager_async", "false");

    const uploadRes = await fetch(`https://api.cloudinary.com/v1_1/${cloudinary.cloudName}/${resourceType}/upload`, {
      method: "POST",
      body: form,
    });
    const uploadJson = await uploadRes.json();
    if (!uploadRes.ok) throw new Error(uploadJson?.error?.message ?? "Cloudinary composition failed");

    const composedUrl: string = uploadJson.eager?.[0]?.secure_url ?? uploadJson.secure_url;

    await admin
      .from("post_media")
      .update({ media_url: composedUrl, media_type: "video" })
      .eq("id", media.id);

    await admin.from("posts").update({ processing_status: "ready", processing_error: null }).eq("id", postId);

    await admin
      .from("sounds")
      .update({ use_count: (binding.sounds?.use_count ?? 0) + 1, updated_at: new Date().toISOString() })
      .eq("id", binding.sound_id);

    return new Response(JSON.stringify({ status: "ready", media_url: composedUrl }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Composition failed";
    try {
      const body = await req.clone().json().catch(() => ({}));
      if (body?.post_id) {
        const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
        const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
        const admin = createClient(supabaseUrl, serviceKey);
        await admin.from("posts").update({ processing_status: "failed", processing_error: message }).eq("id", body.post_id);
      }
    } catch {
      /* ignore */
    }
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
