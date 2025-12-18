-- Create enum for ad networks
CREATE TYPE public.ad_network AS ENUM ('google_adsense', 'propeller_ads', 'adsterra', 'ezoic', 'mediavine', 'custom');

-- Create enum for ad positions
CREATE TYPE public.ad_position AS ENUM ('header', 'footer', 'sidebar_left', 'sidebar_right', 'in_content', 'between_results', 'popup', 'sticky_bottom');

-- Create table for ad network configurations
CREATE TABLE public.ad_network_configs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  network ad_network NOT NULL,
  publisher_id TEXT,
  account_email TEXT,
  is_enabled BOOLEAN DEFAULT false,
  is_approved BOOLEAN DEFAULT false,
  verification_code TEXT,
  settings JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create table for ad units
CREATE TABLE public.ad_units (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  network ad_network NOT NULL,
  position ad_position NOT NULL,
  ad_slot_id TEXT,
  ad_code TEXT,
  width INTEGER,
  height INTEGER,
  is_responsive BOOLEAN DEFAULT true,
  is_enabled BOOLEAN DEFAULT true,
  target_countries TEXT[] DEFAULT ARRAY[]::TEXT[],
  target_pages TEXT[] DEFAULT ARRAY[]::TEXT[],
  display_order INTEGER DEFAULT 0,
  impressions INTEGER DEFAULT 0,
  clicks INTEGER DEFAULT 0,
  revenue DECIMAL(10,4) DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create table for ad performance tracking
CREATE TABLE public.ad_impressions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  ad_unit_id UUID REFERENCES public.ad_units(id) ON DELETE CASCADE,
  user_id UUID,
  page_url TEXT,
  country TEXT,
  device_type TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.ad_network_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_impressions ENABLE ROW LEVEL SECURITY;

-- Admin only policies for network configs
CREATE POLICY "Only admins can manage ad network configs"
ON public.ad_network_configs
FOR ALL
USING (public.has_role(auth.uid(), 'admin'));

-- Admin only policies for ad units
CREATE POLICY "Only admins can manage ad units"
ON public.ad_units
FOR ALL
USING (public.has_role(auth.uid(), 'admin'));

-- Public read for enabled ad units (for displaying ads)
CREATE POLICY "Anyone can view enabled ad units"
ON public.ad_units
FOR SELECT
USING (is_enabled = true);

-- Anyone can insert ad impressions (for tracking)
CREATE POLICY "Anyone can insert ad impressions"
ON public.ad_impressions
FOR INSERT
WITH CHECK (true);

-- Only admins can view impressions
CREATE POLICY "Only admins can view ad impressions"
ON public.ad_impressions
FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

-- Create indexes for performance
CREATE INDEX idx_ad_units_position ON public.ad_units(position);
CREATE INDEX idx_ad_units_enabled ON public.ad_units(is_enabled);
CREATE INDEX idx_ad_impressions_unit ON public.ad_impressions(ad_unit_id);
CREATE INDEX idx_ad_impressions_date ON public.ad_impressions(created_at);

-- Create function to increment impressions
CREATE OR REPLACE FUNCTION public.increment_ad_impression(
  _ad_unit_id UUID,
  _user_id UUID DEFAULT NULL,
  _page_url TEXT DEFAULT NULL,
  _country TEXT DEFAULT NULL,
  _device_type TEXT DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Update counter on ad unit
  UPDATE public.ad_units
  SET impressions = impressions + 1,
      updated_at = now()
  WHERE id = _ad_unit_id;
  
  -- Log detailed impression
  INSERT INTO public.ad_impressions (ad_unit_id, user_id, page_url, country, device_type)
  VALUES (_ad_unit_id, _user_id, _page_url, _country, _device_type);
END;
$$;

-- Insert default ad network configs
INSERT INTO public.ad_network_configs (network, publisher_id, settings)
VALUES 
  ('google_adsense', 'pub-5798221931387116', '{"auto_ads": false}'),
  ('propeller_ads', NULL, '{}'),
  ('adsterra', NULL, '{}'),
  ('ezoic', NULL, '{}');

-- Create updated_at trigger
CREATE TRIGGER update_ad_network_configs_updated_at
BEFORE UPDATE ON public.ad_network_configs
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_ad_units_updated_at
BEFORE UPDATE ON public.ad_units
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();