DROP POLICY IF EXISTS "System can insert notifications" ON public.notifications;
DROP POLICY IF EXISTS "System can insert vietqr logs" ON public.vietqr_transaction_logs;
DROP POLICY IF EXISTS "System can insert fraud alerts" ON public.fraud_alerts;
DROP POLICY IF EXISTS "System can insert audit logs" ON public.credit_audit_log;
DROP POLICY IF EXISTS "Anyone can insert ad impressions" ON public.ad_impressions;
DROP POLICY IF EXISTS "System can insert leaderboard history" ON public.weekly_leaderboard_history;

DROP POLICY IF EXISTS "Anyone can read prompt cache" ON public.prompt_cache;
DROP POLICY IF EXISTS "Anyone can read pi settings" ON public.pi_settings;
CREATE POLICY "Admins can read pi settings" ON public.pi_settings FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Anyone can view leaderboard history" ON public.weekly_leaderboard_history;
CREATE POLICY "Signed-in users can view leaderboard history" ON public.weekly_leaderboard_history FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Anyone can view collection items" ON public.collection_items;
CREATE POLICY "Signed-in users can view collection items" ON public.collection_items FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can upload their own style images" ON storage.objects;
CREATE POLICY "Users can upload their own style images" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'style-images' AND owner_id = (select auth.uid()::text));
DROP POLICY IF EXISTS "Authenticated users can upload generated images" ON storage.objects;
CREATE POLICY "Authenticated users can upload generated images" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'generated-images' AND owner_id = (select auth.uid()::text));
DROP POLICY IF EXISTS "Users can upload to collection-images" ON storage.objects;
CREATE POLICY "Users can upload to collection-images" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'collection-images' AND owner_id = (select auth.uid()::text));
DROP POLICY IF EXISTS "Users can update their own images in collection-images" ON storage.objects;
CREATE POLICY "Users can update their own images in collection-images" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'collection-images' AND owner_id = (select auth.uid()::text)) WITH CHECK (bucket_id = 'collection-images' AND owner_id = (select auth.uid()::text));
DROP POLICY IF EXISTS "Users can delete their own images in collection-images" ON storage.objects;
CREATE POLICY "Users can delete their own images in collection-images" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'collection-images' AND owner_id = (select auth.uid()::text));