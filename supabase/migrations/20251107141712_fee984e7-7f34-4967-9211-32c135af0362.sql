-- Create processed_images table to store AI image processing results
CREATE TABLE IF NOT EXISTS public.processed_images (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  original_url TEXT,
  processed_url TEXT NOT NULL,
  operation_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.processed_images ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view their own processed images"
ON public.processed_images
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own processed images"
ON public.processed_images
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own processed images"
ON public.processed_images
FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own processed images"
ON public.processed_images
FOR DELETE
USING (auth.uid() = user_id);

-- Create index for better query performance
CREATE INDEX idx_processed_images_user_id ON public.processed_images(user_id);
CREATE INDEX idx_processed_images_created_at ON public.processed_images(created_at DESC);

-- Create function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_processed_images_updated_at
BEFORE UPDATE ON public.processed_images
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();