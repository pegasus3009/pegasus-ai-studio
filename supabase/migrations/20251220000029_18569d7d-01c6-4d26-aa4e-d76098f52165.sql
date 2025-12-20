-- Insert default configurations for new Vietnamese ad networks
-- Check if they don't exist first
INSERT INTO ad_network_configs (network, is_enabled, is_approved)
SELECT 'coc_coc_ads', false, false
WHERE NOT EXISTS (SELECT 1 FROM ad_network_configs WHERE network = 'coc_coc_ads');

INSERT INTO ad_network_configs (network, is_enabled, is_approved)
SELECT 'zmedia', false, false
WHERE NOT EXISTS (SELECT 1 FROM ad_network_configs WHERE network = 'zmedia');

INSERT INTO ad_network_configs (network, is_enabled, is_approved)
SELECT 'admicro', false, false
WHERE NOT EXISTS (SELECT 1 FROM ad_network_configs WHERE network = 'admicro');