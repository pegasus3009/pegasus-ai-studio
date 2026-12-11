-- Read-only regression check: unpublished collection items are not shared
-- merely because the caller is signed in. Returns 1; otherwise fails.
SELECT 1 / CASE WHEN
  (SELECT relrowsecurity FROM pg_class
   WHERE oid = 'public.collection_items'::regclass)
  AND (SELECT count(*) = 1 FROM pg_policies
       WHERE schemaname = 'public' AND tablename = 'collection_items'
         AND cmd IN ('SELECT', 'ALL'))
  AND EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'collection_items'
      AND policyname = 'Signed-in users can view collection items'
      AND cmd = 'SELECT'
      AND roles = ARRAY['authenticated']::name[]
      AND qual LIKE '%added_by = ( SELECT auth.uid()%'
      AND qual LIKE '%has_role(%'
      AND qual LIKE '%admin%'
      AND qual LIKE '%c.id = collection_items.collection_id%'
      AND qual LIKE '%c.is_active = true%'
      AND qual LIKE '%s.id = collection_items.style_id%'
      AND qual LIKE '%s.is_approved = true%'
      AND qual NOT LIKE '%IS NOT NULL%'
  )
THEN 1 ELSE 0 END AS scoped_collection_item_access;