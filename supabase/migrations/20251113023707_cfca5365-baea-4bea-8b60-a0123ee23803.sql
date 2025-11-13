-- Add policy for admins to insert creative styles
CREATE POLICY "Admins can insert styles"
ON public.creative_styles
FOR INSERT
TO authenticated
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));