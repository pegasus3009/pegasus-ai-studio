
-- Migration to convert custom_prompts from string[] to jsonb array of objects
-- This allows each option to have different processing parameters

-- First, create a temporary column to store the new format
ALTER TABLE trend_templates ADD COLUMN IF NOT EXISTS custom_prompts_new jsonb DEFAULT '[]'::jsonb;

-- Convert existing custom_prompts data to new format
-- Each string prompt becomes an object with default transformMode: 1
UPDATE trend_templates
SET custom_prompts_new = (
  CASE 
    WHEN jsonb_typeof(custom_prompts) = 'array' THEN
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'prompt', elem::text,
            'transformMode', 1,
            'intensity', 70,
            'operation', 'apply-style'
          )
        )
        FROM jsonb_array_elements_text(custom_prompts) elem
      )
    ELSE '[]'::jsonb
  END
)
WHERE custom_prompts IS NOT NULL;

-- Drop old column and rename new one
ALTER TABLE trend_templates DROP COLUMN custom_prompts;
ALTER TABLE trend_templates RENAME COLUMN custom_prompts_new TO custom_prompts;

-- Add comment to document the structure
COMMENT ON COLUMN trend_templates.custom_prompts IS 'Array of objects with structure: {prompt: string, transformMode?: 1|2|3, intensity?: number, operation?: "apply-style"|"mimic-style", options?: any}';
