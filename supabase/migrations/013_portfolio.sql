CREATE TABLE IF NOT EXISTS public.app_portfolio_projects (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title varchar(120) NOT NULL,
  description text NOT NULL,
  technologies varchar(300) NOT NULL DEFAULT '',
  demo_url varchar(2000) NOT NULL DEFAULT '',
  source_url varchar(2000) NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Public reads and owner writes go through the server; no client policies.
ALTER TABLE public.app_portfolio_projects ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.app_portfolio_projects FROM anon, authenticated;
