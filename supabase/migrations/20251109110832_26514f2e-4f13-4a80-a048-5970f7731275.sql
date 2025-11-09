-- Create translations table for storing UI translations
CREATE TABLE public.translations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  translation_key TEXT NOT NULL,
  language TEXT NOT NULL,
  translation_value TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'ui',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(translation_key, language)
);

-- Create dynamic_content_translations for database content
CREATE TABLE public.dynamic_content_translations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  content_type TEXT NOT NULL,
  content_id TEXT NOT NULL,
  field_name TEXT NOT NULL,
  language TEXT NOT NULL,
  translated_value TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(content_type, content_id, field_name, language)
);

-- Enable RLS
ALTER TABLE public.translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dynamic_content_translations ENABLE ROW LEVEL SECURITY;

-- RLS policies for translations
CREATE POLICY "Anyone can view translations"
  ON public.translations FOR SELECT
  USING (true);

CREATE POLICY "Admins can manage translations"
  ON public.translations FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

-- RLS policies for dynamic content translations
CREATE POLICY "Anyone can view dynamic translations"
  ON public.dynamic_content_translations FOR SELECT
  USING (true);

CREATE POLICY "Admins can manage dynamic translations"
  ON public.dynamic_content_translations FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Create indexes for better performance
CREATE INDEX idx_translations_key_lang ON public.translations(translation_key, language);
CREATE INDEX idx_dynamic_translations_lookup ON public.dynamic_content_translations(content_type, content_id, language);

-- Add trigger for updated_at
CREATE TRIGGER update_translations_updated_at
  BEFORE UPDATE ON public.translations
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_dynamic_translations_updated_at
  BEFORE UPDATE ON public.dynamic_content_translations
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();