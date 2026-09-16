BEGIN;

CREATE TABLE IF NOT EXISTS public.app_project_task_assignees (
  task_id bigint NOT NULL REFERENCES public.app_project_tasks(id) ON DELETE CASCADE,
  user_id integer NOT NULL REFERENCES public.app_users(id) ON DELETE RESTRICT,
  PRIMARY KEY (task_id, user_id)
);
CREATE INDEX IF NOT EXISTS app_project_task_assignees_user_idx
  ON public.app_project_task_assignees(user_id, task_id);
ALTER TABLE public.app_project_task_assignees ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.app_project_task_assignees FROM anon, authenticated;
GRANT ALL ON public.app_project_task_assignees TO service_role;

INSERT INTO public.app_project_task_assignees(task_id, user_id)
SELECT id, assignee_id FROM public.app_project_tasks WHERE assignee_id IS NOT NULL
ON CONFLICT DO NOTHING;

-- Task fields and the complete assignee set must commit or roll back together.
-- Only the server (which authenticates and authorizes the actor) may call this.
CREATE OR REPLACE FUNCTION public.save_project_task(
  p_task_id bigint, p_task jsonb, p_assignee_ids integer[]
) RETURNS bigint
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_task public.app_project_tasks;
  v_ids integer[];
BEGIN
  IF p_assignee_ids IS NULL OR array_position(p_assignee_ids, NULL) IS NOT NULL THEN
    RAISE EXCEPTION 'Invalid assignees';
  END IF;
  SELECT COALESCE(array_agg(DISTINCT id ORDER BY id), ARRAY[]::integer[])
    INTO v_ids FROM unnest(p_assignee_ids) AS id;

  IF p_task_id IS NOT NULL THEN
    SELECT * INTO STRICT v_task FROM public.app_project_tasks WHERE id = p_task_id FOR UPDATE;
  END IF;
  v_task := jsonb_populate_record(v_task, p_task);

  -- Lock memberships until commit so removal cannot race with this save.
  PERFORM 1 FROM public.app_project_members
    WHERE project_id = v_task.project_id AND user_id = ANY(v_ids) FOR KEY SHARE;
  IF (SELECT count(*) FROM public.app_project_members
      WHERE project_id = v_task.project_id AND user_id = ANY(v_ids)) <> cardinality(v_ids) THEN
    RAISE EXCEPTION 'Assignee is not a project member';
  END IF;

  IF p_task_id IS NULL THEN
    INSERT INTO public.app_project_tasks (
      project_id, case_code, work_type, priority, assignee_id, status,
      start_date, due_date, note, created_by
    ) VALUES (
      v_task.project_id, v_task.case_code, v_task.work_type, v_task.priority, v_ids[1], v_task.status,
      v_task.start_date, v_task.due_date, v_task.note, v_task.created_by
    ) RETURNING id INTO p_task_id;
  ELSE
    UPDATE public.app_project_tasks SET
      project_id = v_task.project_id, case_code = v_task.case_code,
      work_type = v_task.work_type, priority = v_task.priority,
      assignee_id = v_ids[1], status = v_task.status,
      start_date = v_task.start_date, due_date = v_task.due_date,
      note = v_task.note, updated_at = now()
    WHERE id = p_task_id;
  END IF;

  DELETE FROM public.app_project_task_assignees WHERE task_id = p_task_id;
  INSERT INTO public.app_project_task_assignees(task_id, user_id)
    SELECT p_task_id, unnest(v_ids);
  RETURN p_task_id;
END;
$$;
REVOKE ALL ON FUNCTION public.save_project_task(bigint, jsonb, integer[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_project_task(bigint, jsonb, integer[]) TO service_role;

COMMIT;
