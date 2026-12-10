-- Read-only regression check: weekly reward history must be owner-only.
-- Returns 1 on success; division by zero fails the check otherwise.
SELECT 1 / CASE WHEN
  (SELECT relrowsecurity FROM pg_class
   WHERE oid = 'public.weekly_leaderboard_history'::regclass)
  AND (SELECT count(*) = 1 FROM pg_policies
       WHERE schemaname = 'public'
         AND tablename = 'weekly_leaderboard_history')
  AND EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'weekly_leaderboard_history'
      AND cmd = 'SELECT'
      AND permissive = 'PERMISSIVE'
      AND roles = ARRAY['authenticated']::name[]
      AND qual LIKE '%SELECT auth.uid()%'
      AND qual LIKE '%= user_id)%'
      AND qual NOT LIKE '% OR %'
  )
THEN 1 ELSE 0 END AS owner_only_history_access;