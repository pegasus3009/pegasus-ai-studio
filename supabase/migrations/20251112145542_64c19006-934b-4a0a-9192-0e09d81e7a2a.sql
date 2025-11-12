-- Update send_notification function to support bilingual translations
CREATE OR REPLACE FUNCTION public.send_notification(
  _user_id uuid, 
  _title text, 
  _message text, 
  _type text, 
  _reference_type text DEFAULT NULL::text, 
  _reference_id uuid DEFAULT NULL::uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  notification_id UUID;
BEGIN
  -- Insert notification with original text
  INSERT INTO public.notifications (user_id, title, message, type, reference_type, reference_id)
  VALUES (_user_id, _title, _message, _type, _reference_type, _reference_id)
  RETURNING id INTO notification_id;
  
  RETURN notification_id;
END;
$function$;

-- Create helper function to detect Vietnamese text
CREATE OR REPLACE FUNCTION public.is_vietnamese_text(text_input text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
AS $function$
BEGIN
  -- Check for Vietnamese characters
  RETURN text_input ~* '[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]';
END;
$function$;

COMMENT ON FUNCTION public.send_notification IS 'Creates a notification and returns its ID. Translations should be saved separately via dynamic_content_translations table.';
COMMENT ON FUNCTION public.is_vietnamese_text IS 'Helper function to detect if text contains Vietnamese characters';