-- Update collection_items RLS policy to only allow admins to add items
DROP POLICY IF EXISTS "Authenticated users can add items to collections" ON public.collection_items;

CREATE POLICY "Only admins can add items to collections"
ON public.collection_items
FOR INSERT
TO authenticated
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));