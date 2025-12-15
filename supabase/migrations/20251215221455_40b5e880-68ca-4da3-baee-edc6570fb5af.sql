-- Add zalo_number column to profiles table
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS zalo_number TEXT;