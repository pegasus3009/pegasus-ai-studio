-- Create table for saving successful prompts history
CREATE TABLE IF NOT EXISTS public.prompt_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  original_prompt TEXT NOT NULL,
  enhanced_prompt TEXT,
  category TEXT,
  result_image_url TEXT,
  is_favorite BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.prompt_history ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view their own prompt history"
  ON public.prompt_history
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own prompt history"
  ON public.prompt_history
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own prompt history"
  ON public.prompt_history
  FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own prompt history"
  ON public.prompt_history
  FOR DELETE
  USING (auth.uid() = user_id);

-- Create index for faster queries
CREATE INDEX idx_prompt_history_user_id ON public.prompt_history(user_id);
CREATE INDEX idx_prompt_history_category ON public.prompt_history(category);
CREATE INDEX idx_prompt_history_is_favorite ON public.prompt_history(is_favorite);

-- Trigger for updated_at
CREATE TRIGGER update_prompt_history_updated_at
  BEFORE UPDATE ON public.prompt_history
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();