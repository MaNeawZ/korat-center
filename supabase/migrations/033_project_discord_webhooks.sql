BEGIN;
CREATE TABLE IF NOT EXISTS public.app_project_discord_webhooks (
  project_id bigint PRIMARY KEY REFERENCES public.app_projects(id) ON DELETE CASCADE,
  webhook_url text NOT NULL CHECK (webhook_url ~ '^https://discord[.]com/api/webhooks/[0-9]+/[A-Za-z0-9_-]+$'),
  channel_id text NOT NULL CHECK (channel_id ~ '^[0-9]{17,20}$')
);
ALTER TABLE public.app_project_discord_webhooks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.app_project_discord_webhooks FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.app_project_discord_webhooks TO service_role;
COMMIT;
