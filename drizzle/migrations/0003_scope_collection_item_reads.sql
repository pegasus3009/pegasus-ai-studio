ALTER POLICY "Signed-in users can view collection items"
ON public.collection_items
TO authenticated
USING (
  added_by = (SELECT auth.uid())
  OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  OR (
    EXISTS (
      SELECT 1 FROM public.collections AS c
      WHERE c.id = collection_items.collection_id AND c.is_active = true
    )
    AND EXISTS (
      SELECT 1 FROM public.creative_styles AS s
      WHERE s.id = collection_items.style_id AND s.is_approved = true
    )
  )
);