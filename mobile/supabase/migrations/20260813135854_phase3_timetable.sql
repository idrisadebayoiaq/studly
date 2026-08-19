-- Reconciled from live Supabase migration ledger on 2026-08-16.
-- Version: 20260813135854  Name: phase3_timetable

-- Phase 3: Timetable
CREATE TABLE IF NOT EXISTS public.timetables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  semester_start date NOT NULL,
  semester_end date NOT NULL,
  is_active boolean DEFAULT true,
  source_method text CHECK (source_method IN ('scan', 'manual', 'import')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.timetable_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  timetable_id uuid NOT NULL REFERENCES public.timetables(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id uuid REFERENCES public.courses(id) ON DELETE SET NULL,
  day_of_week int NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time time NOT NULL,
  end_time time NOT NULL,
  subject text NOT NULL,
  course_code text,
  room text,
  lecturer text,
  recurrence_rule text DEFAULT 'weekly',
  recurrence_end date,
  reminder_minutes int DEFAULT 10,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.timetable_exceptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id uuid NOT NULL REFERENCES public.timetable_entries(id) ON DELETE CASCADE,
  exception_date date NOT NULL,
  type text NOT NULL CHECK (type IN ('cancelled', 'modified')),
  override_start time,
  override_end time,
  override_room text,
  created_at timestamptz DEFAULT now(),
  UNIQUE(entry_id, exception_date)
);

ALTER TABLE public.timetables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timetable_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timetable_exceptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "timetables_own" ON public.timetables FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "timetable_entries_own" ON public.timetable_entries FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "timetable_exceptions_own" ON public.timetable_exceptions FOR ALL TO authenticated USING (
  EXISTS (SELECT 1 FROM public.timetable_entries e WHERE e.id = entry_id AND e.user_id = auth.uid())
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.timetable_entries e WHERE e.id = entry_id AND e.user_id = auth.uid())
);

DROP TRIGGER IF EXISTS timetables_updated_at ON public.timetables;
CREATE TRIGGER timetables_updated_at BEFORE UPDATE ON public.timetables FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
DROP TRIGGER IF EXISTS timetable_entries_updated_at ON public.timetable_entries;
CREATE TRIGGER timetable_entries_updated_at BEFORE UPDATE ON public.timetable_entries FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- Theme preference on user_settings
CREATE TABLE IF NOT EXISTS public.user_settings (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  theme_mode text DEFAULT 'system' CHECK (theme_mode IN ('light', 'dark', 'system')),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "user_settings_own" ON public.user_settings FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.handle_new_user_settings()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.user_settings (user_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created_settings ON auth.users;
CREATE TRIGGER on_auth_user_created_settings AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_settings();

-- Welcome push via edge function on signup
CREATE OR REPLACE FUNCTION public.send_welcome_notification()
RETURNS trigger AS $$
BEGIN
  PERFORM net.http_post(
    url := current_setting('app.settings.supabase_url', true) || '/functions/v1/send-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key', true)
    ),
    body := jsonb_build_object(
      'user_id', NEW.id::text,
      'title', 'Welcome to Studly! 🎓',
      'body', 'Your student ecosystem is ready. Set up your timetable and start organizing your school life.',
      'data', jsonb_build_object('type', 'welcome')
    )
  );
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
