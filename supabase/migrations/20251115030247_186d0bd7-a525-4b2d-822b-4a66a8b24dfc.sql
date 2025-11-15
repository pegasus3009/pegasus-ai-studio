-- Grant execute permissions on credit management functions to authenticated users
-- These functions have internal security checks that verify admin role

GRANT EXECUTE ON FUNCTION public.add_credits(uuid, integer, text, text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.deduct_credit(uuid, integer, uuid) TO authenticated;

-- Also grant execute on the has_role function which is used for authorization checks
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated;