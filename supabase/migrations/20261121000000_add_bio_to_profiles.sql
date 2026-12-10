-- Add bio column to profiles table for user profile about/introduction
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS bio TEXT;
