-- Add share_token column to social_network_ids table for public sharing
ALTER TABLE social_network_ids 
ADD COLUMN IF NOT EXISTS share_token TEXT UNIQUE,
ADD COLUMN IF NOT EXISTS is_public BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS shared_at TIMESTAMP WITH TIME ZONE;

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_social_network_ids_share_token ON social_network_ids(share_token) WHERE share_token IS NOT NULL;

-- Function to generate share token
CREATE OR REPLACE FUNCTION generate_share_token()
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  token TEXT;
BEGIN
  -- Generate random 12 character token
  token := encode(gen_random_bytes(9), 'base64');
  token := replace(token, '/', '_');
  token := replace(token, '+', '-');
  token := substring(token, 1, 12);
  RETURN token;
END;
$$;

-- Add RLS policy for public access to shared cards
CREATE POLICY "Anyone can view shared cards"
ON social_network_ids
FOR SELECT
TO public
USING (is_public = true AND share_token IS NOT NULL);