-- Create notifications table
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('info', 'success', 'warning', 'error')),
  is_read BOOLEAN NOT NULL DEFAULT false,
  reference_type TEXT,
  reference_id UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view their own notifications"
  ON public.notifications
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own notifications"
  ON public.notifications
  FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "System can insert notifications"
  ON public.notifications
  FOR INSERT
  WITH CHECK (true);

-- Create index for performance
CREATE INDEX idx_notifications_user_id ON public.notifications(user_id);
CREATE INDEX idx_notifications_created_at ON public.notifications(created_at DESC);

-- Function to send notification
CREATE OR REPLACE FUNCTION public.send_notification(
  _user_id UUID,
  _title TEXT,
  _message TEXT,
  _type TEXT,
  _reference_type TEXT DEFAULT NULL,
  _reference_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  notification_id UUID;
BEGIN
  INSERT INTO public.notifications (user_id, title, message, type, reference_type, reference_id)
  VALUES (_user_id, _title, _message, _type, _reference_type, _reference_id)
  RETURNING id INTO notification_id;
  
  RETURN notification_id;
END;
$$;

-- Trigger function to send notification when creative style is approved/rejected
CREATE OR REPLACE FUNCTION public.notify_style_status_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only notify if is_approved status changed
  IF OLD.is_approved IS DISTINCT FROM NEW.is_approved THEN
    IF NEW.is_approved = true THEN
      -- Approved notification
      PERFORM send_notification(
        NEW.user_id,
        'Phong cách được phê duyệt',
        format('Phong cách "%s" của bạn đã được phê duyệt và hiển thị trong thư viện!', NEW.name),
        'success',
        'creative_style',
        NEW.id
      );
    ELSE
      -- Rejected notification
      PERFORM send_notification(
        NEW.user_id,
        'Phong cách bị từ chối',
        format('Phong cách "%s" của bạn chưa được phê duyệt. Vui lòng thử lại với nội dung phù hợp hơn.', NEW.name),
        'warning',
        'creative_style',
        NEW.id
      );
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger
DROP TRIGGER IF EXISTS creative_style_status_notification ON public.creative_styles;
CREATE TRIGGER creative_style_status_notification
  AFTER UPDATE ON public.creative_styles
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_style_status_change();

-- Update trigger for updated_at
CREATE TRIGGER update_notifications_updated_at
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();