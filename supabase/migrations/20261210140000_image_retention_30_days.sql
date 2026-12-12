-- Chính sách lưu ảnh: tự xoá dữ liệu ảnh người dùng sau 30 ngày (processed_images + ai_generated_images).
-- Tệp trong Storage (style-images/ai-inputs) được xoá bởi edge function process-image (_shared/retention.ts).
CREATE OR REPLACE FUNCTION public.cleanup_old_processed_images()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.processed_images WHERE created_at < NOW() - INTERVAL '30 days';
  DELETE FROM public.ai_generated_images WHERE created_at < NOW() - INTERVAL '30 days';
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_old_processed_images() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_old_processed_images() TO service_role;
