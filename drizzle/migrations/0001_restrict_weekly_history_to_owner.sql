ALTER POLICY "Signed-in users can view leaderboard history"
ON public.weekly_leaderboard_history
TO authenticated
USING ((SELECT auth.uid()) = user_id);