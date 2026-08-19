import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const MAX_BYTES = 50 * 1024 * 1024; // 50 MB
const MAX_AGE_SEC = 15 * 60;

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

function bucketForPublicId(publicId: string): string {
  const purpose = publicId.split("_")[0] || "other";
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
      return "post-media";
  }
}

function extFromMime(mime: string, fallback: string) {
  const map: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/heic": "heic",
    "video/mp4": "mp4",
    "video/quicktime": "mov",
    "video/webm": "webm",
  };
  return map[mime.toLowerCase()] || fallback;
}

function ownerFromFolder(folder: string): string {
  // studly/users|{posts|communities|academic|chats}/{id}/...
  const parts = folder.split("/").filter(Boolean);
  if (parts[0] === "studly" && parts.length >= 3) return parts[2];
  return "unknown";
}

const DANGEROUS_EXT = new Set([
  "exe", "bat", "cmd", "com", "scr", "pif", "msi", "dll", "sys", "apk", "dmg", "iso",
  "js", "jse", "vbs", "vbe", "ws", "wsf", "wsh", "ps1", "sh", "bash", "cgi",
  "html", "htm", "hta", "svg", "php", "phtml", "jar", "class", "war", "ear",
  "docm", "xlsm", "pptm", "xlsb", "xlam",
]);

const DANGEROUS_MIME = new Set([
  "application/x-msdownload",
  "application/x-dosexec",
  "application/vnd.microsoft.portable-executable",
  "application/x-msdos-program",
  "application/x-executable",
  "application/x-sh",
  "application/x-bat",
  "application/javascript",
  "text/javascript",
  "text/html",
  "application/xhtml+xml",
  "image/svg+xml",
]);

function isDangerousUpload(bytes: Uint8Array, mime: string, filename: string) {
  if (bytes.length >= 2 && bytes[0] === 0x4d && bytes[1] === 0x5a) return true;
  if (bytes.length >= 4 && bytes[0] === 0x7f && bytes[1] === 0x45 && bytes[2] === 0x4c && bytes[3] === 0x46) return true;
  const head = new TextDecoder().decode(bytes.slice(0, 256)).trimStart().toLowerCase();
  if (head.startsWith("#!") || head.startsWith("<html") || head.startsWith("<svg") || head.startsWith("<!doctype html")) {
    return true;
  }
  const ext = (filename.split(".").pop() || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return DANGEROUS_EXT.has(ext) || DANGEROUS_MIME.has(mime.toLowerCase());
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const signSecret = mediaSignSecret();
    if (!signSecret) {
      return new Response(JSON.stringify({ error: "Upload signing is not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const form = await req.formData();
    const file = form.get("file");
    const timestamp = String(form.get("timestamp") ?? "");
    const signature = String(form.get("signature") ?? "");
    const folder = String(form.get("folder") ?? "");
    const publicId = String(form.get("public_id") ?? "");

    if (!(file instanceof File)) {
      return new Response(JSON.stringify({ error: "Missing file" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!timestamp || !signature || !folder || !publicId) {
      return new Response(JSON.stringify({ error: "Missing signed upload fields" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const ts = Number(timestamp);
    if (!Number.isFinite(ts) || Math.abs(Math.floor(Date.now() / 1000) - ts) > MAX_AGE_SEC) {
      return new Response(JSON.stringify({ error: "Upload signature expired" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const toSign = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}`;
    const expected = await sha1Hex(`${toSign}${signSecret}`);
    if (expected !== signature) {
      return new Response(JSON.stringify({ error: "Invalid upload signature" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (file.size <= 0 || file.size > MAX_BYTES) {
      return new Response(JSON.stringify({ error: "File too large or empty" }), {
        status: 413,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const mime = file.type || "application/octet-stream";
    const nameExt = (file.name.split(".").pop() || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const ext = extFromMime(mime, nameExt || "bin");
    const bucket = bucketForPublicId(publicId);
    const ownerId = ownerFromFolder(folder);
    const path = `${ownerId}/${publicId}.${ext}`;

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const bytes = new Uint8Array(await file.arrayBuffer());
    if (isDangerousUpload(bytes, mime, file.name || publicId)) {
      return new Response(JSON.stringify({ error: "Dangerous or executable document blocked" }), {
        status: 415,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { error: uploadError } = await admin.storage.from(bucket).upload(path, bytes, {
      contentType: mime,
      upsert: true,
    });
    if (uploadError) {
      return new Response(JSON.stringify({ error: uploadError.message || "Storage upload failed" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: pub } = admin.storage.from(bucket).getPublicUrl(path);

    // Shape matches what the mobile Cloudinary client expects
    return new Response(
      JSON.stringify({
        public_id: `${folder}/${publicId}`,
        secure_url: pub.publicUrl,
        bytes: bytes.byteLength,
        format: ext,
        width: null,
        height: null,
        duration: null,
        resource_type: mime.startsWith("video/") ? "video" : "image",
        bucket,
        storage_path: path,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    const message = e instanceof Error ? e.message : "Upload failed";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
