CREATE TABLE IF NOT EXISTS public.app_portfolio_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id integer NOT NULL REFERENCES public.app_portfolio_projects(id) ON DELETE CASCADE,
  storage_path text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS app_portfolio_images_project_idx ON public.app_portfolio_images(project_id);
ALTER TABLE public.app_portfolio_images ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.app_portfolio_images FROM anon, authenticated;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('portfolio-images', 'portfolio-images', true, 3145728, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;
-- Upload/delete use server-side authorization. Public bucket serves portfolio images only.
