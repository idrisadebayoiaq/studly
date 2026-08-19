-- Reconciled from live Supabase migration ledger on 2026-08-16.
-- Version: 20260813231827  Name: schools_find_or_create

-- Allow students to add schools not yet in the catalog (friend matching still uses school_id)

CREATE OR REPLACE FUNCTION public.find_or_create_school(
  p_name text,
  p_city text DEFAULT NULL,
  p_country text DEFAULT 'Nigeria'
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  sid uuid;
  cleaned text := trim(both from coalesce(p_name, ''));
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF length(cleaned) < 2 THEN
    RAISE EXCEPTION 'School name is too short';
  END IF;

  SELECT id INTO sid
  FROM public.schools
  WHERE lower(name) = lower(cleaned)
  LIMIT 1;

  IF sid IS NOT NULL THEN
    RETURN sid;
  END IF;

  INSERT INTO public.schools (name, city, country)
  VALUES (cleaned, NULLIF(trim(both from coalesce(p_city, '')), ''), coalesce(NULLIF(trim(both from coalesce(p_country, '')), ''), 'Nigeria'))
  RETURNING id INTO sid;

  RETURN sid;
END;
$$;

GRANT EXECUTE ON FUNCTION public.find_or_create_school(text, text, text) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.find_or_create_school(text, text, text) FROM anon, PUBLIC;

DROP POLICY IF EXISTS schools_select_all ON public.schools;
CREATE POLICY schools_select_all ON public.schools
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS schools_insert_authenticated ON public.schools;
CREATE POLICY schools_insert_authenticated ON public.schools
  FOR INSERT TO authenticated
  WITH CHECK (true);

