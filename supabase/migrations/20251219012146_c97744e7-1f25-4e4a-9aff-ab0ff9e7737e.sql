-- Create table for ad excluded routes configuration
CREATE TABLE public.ad_excluded_routes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  route TEXT NOT NULL UNIQUE,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.ad_excluded_routes ENABLE ROW LEVEL SECURITY;

-- Allow anyone to read (needed for ad display logic)
CREATE POLICY "Anyone can read excluded routes" 
ON public.ad_excluded_routes 
FOR SELECT 
USING (true);

-- Only admins can modify
CREATE POLICY "Admins can insert excluded routes" 
ON public.ad_excluded_routes 
FOR INSERT 
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update excluded routes" 
ON public.ad_excluded_routes 
FOR UPDATE 
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete excluded routes" 
ON public.ad_excluded_routes 
FOR DELETE 
USING (public.has_role(auth.uid(), 'admin'));

-- Insert default excluded routes
INSERT INTO public.ad_excluded_routes (route, description, is_active) VALUES
('/auth', 'Authentication page', true),
('/login', 'Login page', true),
('/signup', 'Signup page', true),
('/register', 'Register page', true),
('/auth/callback', 'Auth callback page', true);

-- Add trigger for updated_at
CREATE TRIGGER update_ad_excluded_routes_updated_at
BEFORE UPDATE ON public.ad_excluded_routes
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();