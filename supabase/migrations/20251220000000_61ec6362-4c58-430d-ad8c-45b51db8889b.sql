-- Add new Vietnamese ad networks to the ad_network enum
ALTER TYPE ad_network ADD VALUE IF NOT EXISTS 'coc_coc_ads';
ALTER TYPE ad_network ADD VALUE IF NOT EXISTS 'zmedia';
ALTER TYPE ad_network ADD VALUE IF NOT EXISTS 'admicro';