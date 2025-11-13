-- Update function to delete images older than 48 hours instead of 30 days
CREATE OR REPLACE FUNCTION cleanup_old_processed_images()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM processed_images
  WHERE created_at < NOW() - INTERVAL '48 hours';
END;
$$;