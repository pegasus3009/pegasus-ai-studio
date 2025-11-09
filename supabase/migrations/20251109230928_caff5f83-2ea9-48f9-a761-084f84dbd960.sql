-- Insert custom domain setting if not exists
INSERT INTO public.system_settings (setting_key, setting_value, updated_by)
VALUES ('custom_domain', '{"domain": "", "enabled": false}'::jsonb, NULL)
ON CONFLICT (setting_key) DO NOTHING;