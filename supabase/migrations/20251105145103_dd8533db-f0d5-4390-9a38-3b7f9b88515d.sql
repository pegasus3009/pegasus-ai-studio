-- Remove overly permissive policy
DROP POLICY IF EXISTS "Anyone can view payment settings" ON public.payment_settings;

-- Create restrictive policy for authenticated users to view only enabled payment methods
CREATE POLICY "Authenticated users can view enabled payment settings"
ON public.payment_settings
FOR SELECT
TO authenticated
USING (is_enabled = true);