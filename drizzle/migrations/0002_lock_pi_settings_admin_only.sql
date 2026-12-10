REVOKE ALL ON public.pi_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.pi_settings TO authenticated;
GRANT UPDATE (usd_per_pi, network, updated_at) ON public.pi_settings TO authenticated;
GRANT ALL ON public.pi_settings TO service_role;

ALTER TABLE public.pi_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can read pi settings" ON public.pi_settings;
DROP POLICY IF EXISTS "Admins can update pi settings" ON public.pi_settings;

CREATE POLICY "Admins can read pi settings" ON public.pi_settings
  FOR SELECT TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

CREATE POLICY "Admins can update pi settings" ON public.pi_settings
  FOR UPDATE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

ALTER TABLE public.pi_settings DROP CONSTRAINT IF EXISTS pi_settings_usd_per_pi_positive;
ALTER TABLE public.pi_settings ADD CONSTRAINT pi_settings_usd_per_pi_positive CHECK (usd_per_pi > 0);