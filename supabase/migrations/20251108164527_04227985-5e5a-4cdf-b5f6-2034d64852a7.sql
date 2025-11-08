-- Enable realtime for subscriptions table so premium badges update instantly
ALTER PUBLICATION supabase_realtime ADD TABLE public.subscriptions;