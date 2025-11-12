-- Add tags, category, and example_images columns to creative_styles table
ALTER TABLE public.creative_styles
ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS category TEXT,
ADD COLUMN IF NOT EXISTS example_images JSONB DEFAULT '[]';

-- Add index for category filtering
CREATE INDEX IF NOT EXISTS idx_creative_styles_category ON public.creative_styles(category);

-- Add GIN index for tags array for faster searches
CREATE INDEX IF NOT EXISTS idx_creative_styles_tags ON public.creative_styles USING GIN(tags);

COMMENT ON COLUMN public.creative_styles.tags IS 'Array of tag strings for filtering and organization';
COMMENT ON COLUMN public.creative_styles.category IS 'Category classification for the style (e.g., Portrait, Landscape, Abstract)';
COMMENT ON COLUMN public.creative_styles.example_images IS 'JSON array of example image objects with before/after URLs for preview gallery';