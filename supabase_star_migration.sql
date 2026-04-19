-- Migration to add Easter Egg tracking columns to the profiles table
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS star_star1_claimed BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS star_star2_claimed BOOLEAN DEFAULT FALSE;

-- Also ensure we have a square_customer_id field if we didn't already
ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS square_customer_id TEXT;
