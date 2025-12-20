-- Add priority column to ad_network_configs for ordering
ALTER TABLE ad_network_configs 
ADD COLUMN IF NOT EXISTS priority INTEGER DEFAULT 0;

-- Add columns for Vietnamese network specific stats
ALTER TABLE ad_network_configs 
ADD COLUMN IF NOT EXISTS daily_impressions INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS daily_clicks INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS daily_revenue DECIMAL(10,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS monthly_impressions INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS monthly_clicks INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS monthly_revenue DECIMAL(10,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS last_stats_update TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- Set default priorities for networks (lower number = higher priority)
UPDATE ad_network_configs SET priority = 1 WHERE network = 'google_adsense';
UPDATE ad_network_configs SET priority = 2 WHERE network = 'coc_coc_ads';
UPDATE ad_network_configs SET priority = 3 WHERE network = 'zmedia';
UPDATE ad_network_configs SET priority = 4 WHERE network = 'admicro';
UPDATE ad_network_configs SET priority = 5 WHERE network = 'propeller_ads';
UPDATE ad_network_configs SET priority = 6 WHERE network = 'adsterra';
UPDATE ad_network_configs SET priority = 7 WHERE network = 'ezoic';
UPDATE ad_network_configs SET priority = 8 WHERE network = 'mediavine';
UPDATE ad_network_configs SET priority = 9 WHERE network = 'custom';

-- Create table for detailed ad network statistics per day
CREATE TABLE IF NOT EXISTS ad_network_daily_stats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  network public.ad_network NOT NULL,
  stat_date DATE NOT NULL DEFAULT CURRENT_DATE,
  impressions INTEGER DEFAULT 0,
  clicks INTEGER DEFAULT 0,
  revenue DECIMAL(10,2) DEFAULT 0,
  ctr DECIMAL(5,4) DEFAULT 0,
  ecpm DECIMAL(10,4) DEFAULT 0,
  country VARCHAR(2),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(network, stat_date, country)
);

-- Enable RLS
ALTER TABLE ad_network_daily_stats ENABLE ROW LEVEL SECURITY;

-- Only admins can access this table
CREATE POLICY "Admins can manage ad network stats"
ON ad_network_daily_stats
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM user_roles 
    WHERE user_id = auth.uid() 
    AND role = 'admin'
  )
);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_ad_network_daily_stats_date ON ad_network_daily_stats(stat_date DESC);
CREATE INDEX IF NOT EXISTS idx_ad_network_daily_stats_network ON ad_network_daily_stats(network);