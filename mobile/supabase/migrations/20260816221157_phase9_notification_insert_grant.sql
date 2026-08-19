-- Keep authenticated INSERT so admin RLS policies and DEFINER fan-out paths can write
-- notification rows. Recipients still cannot self-insert (no INSERT policy for own rows).
GRANT INSERT ON public.notifications TO authenticated;
