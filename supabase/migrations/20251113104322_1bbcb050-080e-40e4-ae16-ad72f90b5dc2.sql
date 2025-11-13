-- Enable pg_cron extension for scheduled tasks
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Function to automatically delete old processed images (older than 30 days)
CREATE OR REPLACE FUNCTION cleanup_old_processed_images()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM processed_images
  WHERE created_at < NOW() - INTERVAL '30 days';
END;
$$;

-- Schedule cleanup to run daily at 2 AM
SELECT cron.schedule(
  'cleanup-old-processed-images',
  '0 2 * * *', -- Daily at 2 AM
  $$
  SELECT cleanup_old_processed_images();
  $$
);