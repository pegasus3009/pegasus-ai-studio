-- Fix creative_styles INSERT policies
-- Drop existing restrictive policies
DROP POLICY IF EXISTS "Admins can insert styles" ON public.creative_styles;
DROP POLICY IF EXISTS "Users can insert their own styles" ON public.creative_styles;

-- Create a single permissive policy that allows inserts if user is admin OR inserting their own style
CREATE POLICY "Users and admins can insert styles" 
ON public.creative_styles 
FOR INSERT 
TO authenticated
WITH CHECK (
  has_role(auth.uid(), 'admin'::app_role) 
  OR auth.uid() = user_id
);