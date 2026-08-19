import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (!token || token !== serviceRoleKey) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    serviceRoleKey
  );

  const now = new Date().toISOString();

  const { data: pending, error } = await supabase
    .from("scheduled_pushes")
    .select("id, user_id, title, body, reference_type, reference_id, fire_at, sent_at")
    .is("sent_at", null)
    .lte("fire_at", now)
    .limit(100);

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }

  let processed = 0;

  for (const item of pending ?? []) {
    const { data: prefs } = await supabase
      .from("notification_preferences")
      .select("push_enabled, task_reminders, exam_reminders")
      .eq("user_id", item.user_id)
      .maybeSingle();

    if (prefs?.push_enabled === false) {
      await supabase.from("scheduled_pushes").update({ sent_at: now }).eq("id", item.id);
      continue;
    }

    if (item.reference_type === "task" && prefs?.task_reminders === false) {
      await supabase.from("scheduled_pushes").update({ sent_at: now }).eq("id", item.id);
      continue;
    }

    if (item.reference_type === "exam" && prefs?.exam_reminders === false) {
      await supabase.from("scheduled_pushes").update({ sent_at: now }).eq("id", item.id);
      continue;
    }

    await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/send-push`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        user_id: item.user_id,
        title: item.title,
        body: item.body,
        data: { type: item.reference_type, id: item.reference_id },
      }),
    });

    await supabase.from("scheduled_pushes").update({ sent_at: now }).eq("id", item.id);
    processed++;
  }

  return new Response(JSON.stringify({ processed }), {
    headers: { "Content-Type": "application/json" },
  });
});
