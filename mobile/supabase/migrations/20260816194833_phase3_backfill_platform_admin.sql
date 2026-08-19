-- Preserve existing platform super administrators in the new scoped role model.
INSERT INTO public.role_assignments (
  user_id,
  role,
  status,
  granted_by,
  granted_at
)
SELECT
  au.user_id,
  'studly_super_admin',
  'active',
  au.user_id,
  now()
FROM public.admin_users au
WHERE au.role = 'super_admin'
  AND NOT EXISTS (
    SELECT 1
    FROM public.role_assignments ra
    WHERE ra.user_id = au.user_id
      AND ra.role = 'studly_super_admin'
      AND ra.status IN ('pending', 'active', 'suspended')
  );
