import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, type SupabaseClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type EntityType = "post" | "message" | "status";

type MediaAsset = {
  id: string;
  user_id: string;
  provider: "cloudinary" | "supabase";
  media_type: string;
  bucket: string | null;
  storage_path: string | null;
  cloudinary_public_id: string | null;
  secure_url: string | null;
};

type CleanupResult = {
  entity_type: EntityType;
  entity_id: string;
  deleted_assets: number;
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
    // Keep the original value when it is not URI encoded.
  }
  cleaned = cleaned.replace(/^CLOUDINARY_URL\s*=\s*/i, "").trim();
  const match = cleaned.match(
    /^(?:cloudinary:\/\/)?([^:\s]+):([^@\s]+)@([A-Za-z0-9_-]+)\s*$/i,
  );
  if (!match) return null;
  return {
    apiKey: match[1],
    apiSecret: match[2],
    cloudName: match[3].replace(/\/+$/, ""),
  };
}

async function sha1Hex(message: string) {
  const data = new TextEncoder().encode(message);
  const hash = await crypto.subtle.digest("SHA-1", data);
  return [...new Uint8Array(hash)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function publicIdFromCloudinaryUrl(url: string | null) {
  if (!url?.includes("res.cloudinary.com")) return null;
  try {
    const parts = new URL(url).pathname.split("/").filter(Boolean);
    const uploadIndex = parts.indexOf("upload");
    if (uploadIndex < 0) return null;
    const afterUpload = parts.slice(uploadIndex + 1);
    const versionIndex = afterUpload.findIndex((part) => /^v\d+$/.test(part));
    const publicParts = afterUpload.slice(versionIndex >= 0 ? versionIndex + 1 : 0);
    if (!publicParts.length) return null;
    publicParts[publicParts.length - 1] = publicParts[
      publicParts.length - 1
    ].replace(/\.[^.]+$/, "");
    return publicParts.join("/");
  } catch {
    return null;
  }
}

function supabaseLocationFromUrl(url: string) {
  try {
    const marker = "/storage/v1/object/public/";
    const index = url.indexOf(marker);
    if (index < 0) return null;
    const [bucket, ...pathParts] = url.slice(index + marker.length).split("/");
    if (!bucket || !pathParts.length) return null;
    return { bucket, path: decodeURIComponent(pathParts.join("/")) };
  } catch {
    return null;
  }
}

async function destroyCloudinaryAsset(asset: MediaAsset) {
  const config = parseCloudinaryConfig();
  if (!config) throw new Error("Cloudinary credentials are not configured");

  const publicId =
    asset.cloudinary_public_id ?? publicIdFromCloudinaryUrl(asset.secure_url);
  if (!publicId) throw new Error(`Cloudinary public ID missing for asset ${asset.id}`);

  const timestamp = Math.floor(Date.now() / 1000);
  const signature = await sha1Hex(
    `public_id=${publicId}&timestamp=${timestamp}${config.apiSecret}`,
  );
  const form = new URLSearchParams({
    public_id: publicId,
    timestamp: String(timestamp),
    api_key: config.apiKey,
    signature,
  });
  const resourceType =
    asset.media_type === "video" || asset.media_type === "audio"
      ? "video"
      : "image";
  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${config.cloudName}/${resourceType}/destroy`,
    { method: "POST", body: form },
  );
  const result = await response.json();
  if (!response.ok || !["ok", "not found"].includes(result.result)) {
    throw new Error(
      `Cloudinary delete failed for ${asset.id}: ${JSON.stringify(result)}`,
    );
  }
}

async function destroyAsset(admin: SupabaseClient, asset: MediaAsset) {
  if (asset.provider === "cloudinary") {
    await destroyCloudinaryAsset(asset);
  } else {
    if (!asset.bucket || !asset.storage_path) {
      throw new Error(`Supabase storage path missing for asset ${asset.id}`);
    }
    const { error } = await admin.storage
      .from(asset.bucket)
      .remove([asset.storage_path]);
    if (error) throw error;
  }

  if (!asset.id.startsWith("legacy:")) {
    const { error: updateError } = await admin
      .from("media_assets")
      .update({
        status: "deleted",
        secure_url: null,
        thumbnail_url: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", asset.id);
    if (updateError) throw updateError;
  }
}

async function loadEntity(
  admin: SupabaseClient,
  entityType: EntityType,
  entityId: string,
) {
  if (entityType === "post") {
    const { data, error } = await admin
      .from("posts")
      .select("id, user_id, post_media(media_asset_id, media_url, media_type)")
      .eq("id", entityId)
      .single();
    if (error) throw error;
    return {
      ownerId: data.user_id as string,
      assetIds: (data.post_media ?? [])
        .map((row: { media_asset_id: string | null }) => row.media_asset_id)
        .filter(Boolean) as string[],
      mediaRows: data.post_media ?? [],
    };
  }

  if (entityType === "message") {
    const { data, error } = await admin
      .from("messages")
      .select("id, sender_id, message_media(media_asset_id, media_url, media_type)")
      .eq("id", entityId)
      .single();
    if (error) throw error;
    return {
      ownerId: data.sender_id as string,
      assetIds: (data.message_media ?? [])
        .map((row: { media_asset_id: string | null }) => row.media_asset_id)
        .filter(Boolean) as string[],
      mediaRows: data.message_media ?? [],
    };
  }

  const { data, error } = await admin
    .from("status_updates")
    .select("id, user_id, status_items(media_asset_id, media_url, item_type)")
    .eq("id", entityId)
    .single();
  if (error) throw error;
  return {
    ownerId: data.user_id as string,
    assetIds: (data.status_items ?? [])
      .map((row: { media_asset_id: string | null }) => row.media_asset_id)
      .filter(Boolean) as string[],
    mediaRows: (data.status_items ?? []).map(
      (row: {
        media_asset_id: string | null;
        media_url: string | null;
        item_type: string;
      }) => ({
        media_asset_id: row.media_asset_id,
        media_url: row.media_url,
        media_type: row.item_type,
      }),
    ),
  };
}

async function removeEntity(
  admin: SupabaseClient,
  entityType: EntityType,
  entityId: string,
  expectedOwnerId?: string,
): Promise<CleanupResult> {
  const entity = await loadEntity(admin, entityType, entityId);
  if (expectedOwnerId && entity.ownerId !== expectedOwnerId) {
    throw new Error("You do not own this content");
  }

  const uniqueAssetIds = [...new Set(entity.assetIds)];
  const mediaRows = entity.mediaRows as {
    media_asset_id: string | null;
    media_url: string | null;
    media_type: string;
  }[];
  const mediaUrls = [
    ...new Set(mediaRows.map((row) => row.media_url).filter(Boolean) as string[]),
  ];
  let deletedAssets = 0;
  const assetsById = new Map<string, MediaAsset>();
  if (uniqueAssetIds.length) {
    const { data: assets, error } = await admin
      .from("media_assets")
      .select(
        "id, user_id, provider, media_type, bucket, storage_path, cloudinary_public_id, secure_url",
      )
      .in("id", uniqueAssetIds)
      .neq("status", "deleted");
    if (error) throw error;

    for (const asset of (assets ?? []) as MediaAsset[]) assetsById.set(asset.id, asset);
  }

  if (mediaUrls.length) {
    const { data: urlAssets, error } = await admin
      .from("media_assets")
      .select(
        "id, user_id, provider, media_type, bucket, storage_path, cloudinary_public_id, secure_url",
      )
      .in("secure_url", mediaUrls)
      .neq("status", "deleted");
    if (error) throw error;
    for (const asset of (urlAssets ?? []) as MediaAsset[]) {
      assetsById.set(asset.id, asset);
    }
  }

  for (const row of mediaRows) {
    if (
      !row.media_url ||
      row.media_asset_id ||
      [...assetsById.values()].some((asset) => asset.secure_url === row.media_url)
    ) {
      continue;
    }
    const supabaseLocation = supabaseLocationFromUrl(row.media_url);
    const provider = row.media_url.includes("res.cloudinary.com")
      ? "cloudinary"
      : supabaseLocation
        ? "supabase"
        : null;
    if (!provider) {
      throw new Error(`Cannot resolve storage provider for legacy media URL`);
    }
    const legacy: MediaAsset = {
      id: `legacy:${row.media_url}`,
      user_id: entity.ownerId,
      provider,
      media_type: row.media_type,
      bucket: supabaseLocation?.bucket ?? null,
      storage_path: supabaseLocation?.path ?? null,
      cloudinary_public_id: publicIdFromCloudinaryUrl(row.media_url),
      secure_url: row.media_url,
    };
    assetsById.set(legacy.id, legacy);
  }

  for (const asset of assetsById.values()) {
    await destroyAsset(admin, asset);
    deletedAssets += 1;
  }

  if (entityType === "message") {
    const { error: mediaError } = await admin
      .from("message_media")
      .delete()
      .eq("message_id", entityId);
    if (mediaError) throw mediaError;

    const { error } = await admin
      .from("messages")
      .update({
        content: null,
        deleted_for_everyone: true,
        deleted_at: new Date().toISOString(),
      })
      .eq("id", entityId);
    if (error) throw error;
  } else {
    const table = entityType === "post" ? "posts" : "status_updates";
    const { error } = await admin.from(table).delete().eq("id", entityId);
    if (error) throw error;
  }

  return {
    entity_type: entityType,
    entity_id: entityId,
    deleted_assets: deletedAssets,
  };
}

async function cleanupOrphanAssets(admin: SupabaseClient) {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data: candidates, error } = await admin
    .from("media_assets")
    .select(
      "id, user_id, provider, media_type, bucket, storage_path, cloudinary_public_id, secure_url, purpose",
    )
    .in("purpose", ["profile", "banner", "post", "chat", "status", "community"])
    .neq("status", "deleted")
    .lt("created_at", cutoff)
    .limit(100);
  if (error) throw error;

  const deleted: string[] = [];
  const failures: { id: string; error: string }[] = [];
  for (const candidate of candidates ?? []) {
    const checks = await Promise.all([
      admin.from("post_media").select("id").eq("media_asset_id", candidate.id).limit(1),
      admin.from("message_media").select("id").eq("media_asset_id", candidate.id).limit(1),
      admin.from("status_items").select("id").eq("media_asset_id", candidate.id).limit(1),
      admin
        .from("profiles")
        .select("id")
        .or(`avatar_media_id.eq.${candidate.id},banner_media_id.eq.${candidate.id}`)
        .limit(1),
      admin.from("sounds").select("id").eq("media_asset_id", candidate.id).limit(1),
    ]);
    if (checks.some((check) => check.error || (check.data?.length ?? 0) > 0)) {
      continue;
    }

    try {
      await destroyAsset(admin, candidate as MediaAsset);
      deleted.push(candidate.id);
    } catch (cleanupError) {
      failures.push({
        id: candidate.id,
        error:
          cleanupError instanceof Error ? cleanupError.message : "Cleanup failed",
      });
    }
  }
  return { deleted, failures };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json" };
  try {
    const body = await req.json();
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    if (body.mode === "expired_statuses") {
      const { data: storedSecret, error: secretError } = await admin
        .from("system_secrets")
        .select("secret")
        .eq("name", "media_cleanup_cron")
        .single();
      if (
        secretError ||
        !storedSecret?.secret ||
        body.cron_secret !== storedSecret.secret
      ) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: jsonHeaders,
        });
      }

      const { data: expired, error } = await admin
        .from("status_updates")
        .select("id")
        .lte("expires_at", new Date().toISOString())
        .order("expires_at", { ascending: true })
        .limit(100);
      if (error) throw error;

      const results: CleanupResult[] = [];
      const failures: { id: string; error: string }[] = [];
      for (const update of expired ?? []) {
        try {
          results.push(await removeEntity(admin, "status", update.id));
        } catch (error) {
          failures.push({
            id: update.id,
            error: error instanceof Error ? error.message : "Cleanup failed",
          });
        }
      }
      const orphanCleanup = await cleanupOrphanAssets(admin);

      return new Response(
        JSON.stringify({
          cleaned: results.length,
          results,
          failures,
          orphan_cleanup: orphanCleanup,
        }),
        { headers: jsonHeaders },
      );
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: jsonHeaders,
      });
    }
    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const {
      data: { user },
      error: userError,
    } = await userClient.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: jsonHeaders,
      });
    }

    const entityType = body.entity_type as EntityType;
    const entityId = body.entity_id as string;
    if (!["post", "message", "status"].includes(entityType) || !entityId) {
      return new Response(JSON.stringify({ error: "Invalid cleanup request" }), {
        status: 400,
        headers: jsonHeaders,
      });
    }

    const result = await removeEntity(admin, entityType, entityId, user.id);
    return new Response(JSON.stringify({ ok: true, result }), {
      headers: jsonHeaders,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Cleanup failed";
    const notFound = /not found|PGRST116/i.test(message);
    return new Response(JSON.stringify({ error: message }), {
      status: notFound ? 404 : 500,
      headers: jsonHeaders,
    });
  }
});
