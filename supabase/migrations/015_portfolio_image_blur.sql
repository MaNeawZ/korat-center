ALTER TABLE public.app_portfolio_images
  ADD COLUMN IF NOT EXISTS is_blurred boolean NOT NULL DEFAULT false;
