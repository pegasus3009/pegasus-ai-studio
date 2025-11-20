-- Add prompt field to social_id_templates table
ALTER TABLE social_id_templates 
ADD COLUMN IF NOT EXISTS prompt TEXT;