-- Create table for storing social network IDs
CREATE TABLE IF NOT EXISTS public.social_network_ids (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  full_name TEXT NOT NULL,
  username TEXT,
  title TEXT,
  phone TEXT,
  email TEXT,
  website TEXT,
  bio TEXT,
  cta TEXT NOT NULL DEFAULT 'follow',
  export_size TEXT NOT NULL DEFAULT 'standard',
  photo_url TEXT NOT NULL,
  result_url TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.social_network_ids ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view their own social network IDs"
  ON public.social_network_ids
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own social network IDs"
  ON public.social_network_ids
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own social network IDs"
  ON public.social_network_ids
  FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own social network IDs"
  ON public.social_network_ids
  FOR DELETE
  USING (auth.uid() = user_id);

-- Create index for faster queries
CREATE INDEX idx_social_network_ids_user_id ON public.social_network_ids(user_id);

-- Create trigger for updated_at
CREATE TRIGGER update_social_network_ids_updated_at
  BEFORE UPDATE ON public.social_network_ids
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();