ALTER TABLE public.app_portfolio_images
  ADD COLUMN IF NOT EXISTS blur_level integer CHECK (blur_level BETWEEN 0 AND 40);
UPDATE public.app_portfolio_images
SET blur_level = CASE WHEN is_blurred THEN 18 ELSE 0 END
WHERE blur_level IS NULL;
ALTER TABLE public.app_portfolio_images ALTER COLUMN blur_level SET DEFAULT 0;
ALTER TABLE public.app_portfolio_images ALTER COLUMN blur_level SET NOT NULL;
