-- Create system_settings table for admin configuration
CREATE TABLE IF NOT EXISTS public.system_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_key text UNIQUE NOT NULL,
  setting_value jsonb NOT NULL,
  updated_at timestamp with time zone DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id)
);

-- Enable RLS
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- Only admins can read settings
CREATE POLICY "Admins can view system settings"
ON public.system_settings
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Only admins can update settings
CREATE POLICY "Admins can update system settings"
ON public.system_settings
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Only admins can insert settings
CREATE POLICY "Admins can insert system settings"
ON public.system_settings
FOR INSERT
TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Trigger to update timestamp
CREATE TRIGGER update_system_settings_updated_at
BEFORE UPDATE ON public.system_settings
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default settings
INSERT INTO public.system_settings (setting_key, setting_value) VALUES
  ('platform_name', '{"value": "Pegasus AI"}'::jsonb),
  ('support_email', '{"value": "support@pegasus-ai.com"}'::jsonb),
  ('api_providers', '{"lovable": {"enabled": true}, "openai": {"enabled": false, "key": ""}, "stable_diffusion": {"enabled": false, "key": ""}}'::jsonb),
  ('ads_config', '{"adsense": {"enabled": false, "client_id": ""}, "admob": {"enabled": false, "app_id": ""}}'::jsonb)
ON CONFLICT (setting_key) DO NOTHING;