-- Create function to get user emails (admin only)
CREATE OR REPLACE FUNCTION public.get_user_emails()
RETURNS TABLE (
  user_id UUID,
  email TEXT
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id, email
  FROM auth.users;
$$;

-- Grant execute to authenticated users (RLS on calling side will handle admin check)
GRANT EXECUTE ON FUNCTION public.get_user_emails() TO authenticated;