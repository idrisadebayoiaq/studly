import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type DraftEntry = {
  day_of_week: number;
  start_time: string;
  end_time: string;
  subject: string;
  course_code?: string;
  room?: string;
  lecturer?: string;
  reminder_minutes: number;
  confidence: number;
};

const dayMap: Record<string, number> = {
  sunday: 0,
  sun: 0,
  monday: 1,
  mon: 1,
  tuesday: 2,
  tue: 2,
  tues: 2,
  wednesday: 3,
  wed: 3,
  thursday: 4,
  thu: 4,
  thur: 4,
  friday: 5,
  fri: 5,
  saturday: 6,
  sat: 6,
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }
  return btoa(binary);
}

function normalizeTime(hour: string, minute: string, meridiem?: string) {
  let value = Number(hour);
  const mins = Number(minute || "0");
  if (meridiem?.toLowerCase() === "pm" && value < 12) value += 12;
  if (meridiem?.toLowerCase() === "am" && value === 12) value = 0;
  if (value > 23 || mins > 59) return null;
  return `${String(value).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

/** Keep in sync with mobile/lib/timetable-ocr-parser.ts (unit-tested). */
function parseTimetableText(text: string, confidence: number): DraftEntry[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const results: DraftEntry[] = [];
  let currentDay: number | null = null;

  const timePattern =
    /(\d{1,2})(?::?(\d{2}))?\s*(am|pm)?\s*(?:-|–|—|to)\s*(\d{1,2})(?::?(\d{2}))?\s*(am|pm)?/i;

  for (const line of lines) {
    const lower = line.toLowerCase();
    const dayKey = Object.keys(dayMap).find((day) =>
      new RegExp(`\\b${day}\\b`, "i").test(lower)
    );
    if (dayKey) currentDay = dayMap[dayKey];

    const match = line.match(timePattern);
    if (!match || currentDay === null) continue;
    const start = normalizeTime(match[1], match[2] || "00", match[3] || match[6]);
    const end = normalizeTime(match[4], match[5] || "00", match[6] || match[3]);
    if (!start || !end || end <= start) continue;

    let description = line
      .replace(match[0], " ")
      .replace(
        new RegExp(`\\b(${Object.keys(dayMap).join("|")})\\b`, "ig"),
        " "
      )
      .replace(/\s+/g, " ")
      .trim();

    const courseCode = description.match(/\b[A-Z]{2,6}\s?-?\d{2,4}[A-Z]?\b/i)?.[0];
    const roomMatch = description.match(
      /\b(?:room|rm|hall|lab|lt)\s*[:#-]?\s*([A-Z0-9-]{1,12})\b/i
    );
    const room = roomMatch?.[0];
    if (room) description = description.replace(room, " ").replace(/\s+/g, " ").trim();
    if (!description) description = courseCode || "Class";

    results.push({
      day_of_week: currentDay,
      start_time: start,
      end_time: end,
      subject: description.slice(0, 200),
      course_code: courseCode,
      room,
      reminder_minutes: 10,
      confidence: Number(Math.max(0, Math.min(1, confidence)).toFixed(4)),
    });
  }

  return results.slice(0, 200);
}

function averageConfidence(annotation: Record<string, unknown>) {
  const values: number[] = [];
  const pages = (annotation.pages as Record<string, unknown>[] | undefined) ?? [];
  for (const page of pages) {
    const blocks = (page.blocks as Record<string, unknown>[] | undefined) ?? [];
    for (const block of blocks) {
      const paragraphs = (block.paragraphs as Record<string, unknown>[] | undefined) ?? [];
      for (const paragraph of paragraphs) {
        const words = (paragraph.words as Record<string, unknown>[] | undefined) ?? [];
        for (const word of words) {
          if (typeof word.confidence === "number") values.push(word.confidence);
        }
      }
    }
  }
  if (!values.length) return 0.5;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "Unauthorized" }, 401);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const visionKey = Deno.env.get("GOOGLE_CLOUD_VISION_API_KEY")?.trim();
  if (!visionKey) return json({ error: "OCR provider is not configured" }, 503);

  const caller = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const {
    data: { user },
    error: authError,
  } = await caller.auth.getUser();
  if (authError || !user) return json({ error: "Unauthorized" }, 401);

  const { job_id: jobId } = await req.json();
  if (typeof jobId !== "string") return json({ error: "job_id required" }, 400);

  const admin = createClient(url, serviceKey);
  const { data: job } = await admin
    .from("timetable_ocr_jobs")
    .select("id, user_id, media_asset_id, status")
    .eq("id", jobId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!job) return json({ error: "OCR job not found" }, 404);
  if (!["queued", "failed"].includes(job.status)) {
    return json({ error: "OCR job is already being processed" }, 409);
  }

  const { data: asset } = await admin
    .from("media_assets")
    .select("id, user_id, provider, media_type, purpose, bucket, storage_path, mime_type, status")
    .eq("id", job.media_asset_id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (
    !asset ||
    asset.provider !== "supabase" ||
    asset.media_type !== "image" ||
    asset.purpose !== "academic" ||
    !asset.bucket ||
    !asset.storage_path ||
    asset.status === "deleted"
  ) {
    return json({ error: "OCR image is unavailable" }, 400);
  }

  await admin
    .from("timetable_ocr_jobs")
    .update({
      status: "processing",
      provider: "google_vision",
      error_code: null,
      error_message: null,
    })
    .eq("id", job.id);

  try {
    const { data: blob, error: downloadError } = await admin.storage
      .from(asset.bucket)
      .download(asset.storage_path);
    if (downloadError || !blob) throw new Error("Could not read OCR image");
    if (blob.size > 10 * 1024 * 1024) throw new Error("OCR image exceeds 10 MB");

    const content = bytesToBase64(new Uint8Array(await blob.arrayBuffer()));
    const visionResponse = await fetch(
      `https://vision.googleapis.com/v1/images:annotate?key=${encodeURIComponent(visionKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requests: [
            {
              image: { content },
              features: [{ type: "DOCUMENT_TEXT_DETECTION" }],
              imageContext: { languageHints: ["en"] },
            },
          ],
        }),
      }
    );
    const visionJson = await visionResponse.json();
    if (!visionResponse.ok) {
      throw new Error(
        visionJson?.error?.message || `OCR provider returned ${visionResponse.status}`
      );
    }

    const response = visionJson?.responses?.[0] ?? {};
    if (response.error) throw new Error(response.error.message || "OCR failed");
    const annotation = response.fullTextAnnotation ?? {};
    const rawText = String(annotation.text ?? "").trim();
    if (!rawText) throw new Error("No readable timetable text was detected");

    const confidence = averageConfidence(annotation);
    const entries = parseTimetableText(rawText, confidence);
    if (!entries.length) {
      throw new Error(
        "Text was detected, but no day and time rows could be extracted"
      );
    }

    const { error: updateError } = await admin
      .from("timetable_ocr_jobs")
      .update({
        status: "review_ready",
        raw_text: rawText.slice(0, 100_000),
        extracted_entries: entries,
        overall_confidence: confidence,
      })
      .eq("id", job.id)
      .eq("user_id", user.id);
    if (updateError) throw updateError;

    return json({ ok: true, job_id: job.id, entries: entries.length });
  } catch (error) {
    const message = error instanceof Error ? error.message : "OCR processing failed";
    await admin
      .from("timetable_ocr_jobs")
      .update({
        status: "failed",
        error_code: "ocr_processing_failed",
        error_message: message.slice(0, 500),
      })
      .eq("id", job.id)
      .eq("user_id", user.id);
    return json({ error: message }, 422);
  }
});
