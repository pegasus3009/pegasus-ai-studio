-- Add share_token column to ai_generated_images for public sharing
ALTER TABLE public.ai_generated_images 
ADD COLUMN share_token TEXT UNIQUE DEFAULT NULL,
ADD COLUMN is_public BOOLEAN DEFAULT false;

-- Create index for share_token lookups
CREATE INDEX idx_ai_generated_images_share_token ON public.ai_generated_images(share_token) WHERE share_token IS NOT NULL;

-- Create policy for public access via share_token
CREATE POLICY "Anyone can view public shared images"
ON public.ai_generated_images
FOR SELECT
USING (is_public = true AND share_token IS NOT NULL);