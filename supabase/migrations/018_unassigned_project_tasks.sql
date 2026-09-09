-- Allow an explicit "waiting for assignee" selection while retaining the user FK.
ALTER TABLE public.app_project_tasks ALTER COLUMN assignee_id DROP NOT NULL;
