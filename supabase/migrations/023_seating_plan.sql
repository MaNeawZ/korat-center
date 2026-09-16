BEGIN;

CREATE TABLE IF NOT EXISTS public.app_seating_zones (
  id text PRIMARY KEY CHECK (id IN ('A', 'B', 'C')),
  name varchar(60) NOT NULL CHECK (length(btrim(name)) > 0),
  seat_count integer NOT NULL CHECK (seat_count BETWEEN 1 AND 200),
  revision uuid NOT NULL DEFAULT gen_random_uuid()
);

-- Initial capacities supplied by the workspace owner; editable in the page.
INSERT INTO public.app_seating_zones (id, name, seat_count)
VALUES ('A', 'โซน A', 68), ('B', 'โซน B', 51), ('C', 'โซน C', 20)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.app_seat_assignments (
  zone_id text NOT NULL REFERENCES public.app_seating_zones(id),
  seat_number integer NOT NULL CHECK (seat_number BETWEEN 1 AND 200),
  occupant_name varchar(200) NOT NULL CHECK (length(btrim(occupant_name)) > 0),
  employee_id varchar(100) UNIQUE REFERENCES public.app_employees(id) ON UPDATE CASCADE ON DELETE SET NULL,
  note varchar(500) NOT NULL DEFAULT '',
  revision uuid NOT NULL DEFAULT gen_random_uuid(),
  PRIMARY KEY (zone_id, seat_number)
);

ALTER TABLE public.app_seating_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_seat_assignments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.app_seating_zones, public.app_seat_assignments FROM anon, authenticated;
GRANT ALL ON public.app_seating_zones, public.app_seat_assignments TO service_role;

-- Lock the zone for both assignments and resizing to prevent concurrent truncation.
-- Revision checks prevent overwriting another editor's changes.
CREATE OR REPLACE FUNCTION public.save_seat_assignment(
  p_zone text, p_number integer, p_name text, p_employee text,
  p_note text, p_revision uuid, p_clear boolean
) RETURNS text LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_count integer;
  v_revision uuid;
  v_name text;
BEGIN
  SELECT seat_count INTO v_count FROM public.app_seating_zones WHERE id = p_zone FOR UPDATE;
  IF v_count IS NULL OR p_number IS NULL OR p_number < 1 OR p_number > v_count THEN RETURN 'invalid_seat'; END IF;
  SELECT revision INTO v_revision FROM public.app_seat_assignments WHERE zone_id = p_zone AND seat_number = p_number;
  IF v_revision IS DISTINCT FROM p_revision THEN RETURN 'conflict'; END IF;
  IF p_clear IS TRUE THEN
    DELETE FROM public.app_seat_assignments WHERE zone_id = p_zone AND seat_number = p_number;
    RETURN 'ok';
  END IF;
  v_name := btrim(p_name);
  IF p_employee IS NOT NULL THEN
    SELECT first_name || ' ' || last_name INTO v_name FROM public.app_employees WHERE id = p_employee AND status = 'active' FOR SHARE;
    IF NOT FOUND THEN RETURN 'invalid_employee'; END IF;
  END IF;
  IF v_name IS NULL OR length(v_name) = 0 OR length(v_name) > 200 OR p_note IS NULL OR length(p_note) > 500 THEN RETURN 'invalid'; END IF;
  INSERT INTO public.app_seat_assignments (zone_id, seat_number, occupant_name, employee_id, note)
  VALUES (p_zone, p_number, v_name, p_employee, btrim(p_note))
  ON CONFLICT (zone_id, seat_number) DO UPDATE SET
    occupant_name = EXCLUDED.occupant_name, employee_id = EXCLUDED.employee_id,
    note = EXCLUDED.note, revision = gen_random_uuid();
  RETURN 'ok';
EXCEPTION WHEN unique_violation THEN RETURN 'employee_assigned';
END;
$$;

CREATE OR REPLACE FUNCTION public.save_seating_zone(p_zone text, p_name text, p_count integer, p_revision uuid)
RETURNS text LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_revision uuid;
BEGIN
  SELECT revision INTO v_revision FROM public.app_seating_zones WHERE id = p_zone FOR UPDATE;
  IF NOT FOUND THEN RETURN 'invalid'; END IF;
  IF v_revision IS DISTINCT FROM p_revision THEN RETURN 'conflict'; END IF;
  IF p_name IS NULL OR length(btrim(p_name)) = 0 OR length(btrim(p_name)) > 60 OR p_count IS NULL OR p_count NOT BETWEEN 1 AND 200 THEN RETURN 'invalid'; END IF;
  IF EXISTS (SELECT 1 FROM public.app_seat_assignments WHERE zone_id = p_zone AND seat_number > p_count) THEN RETURN 'occupied'; END IF;
  UPDATE public.app_seating_zones SET name = btrim(p_name), seat_count = p_count, revision = gen_random_uuid() WHERE id = p_zone;
  RETURN 'ok';
END;
$$;

REVOKE ALL ON FUNCTION public.save_seat_assignment(text, integer, text, text, text, uuid, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.save_seating_zone(text, text, integer, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_seat_assignment(text, integer, text, text, text, uuid, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.save_seating_zone(text, text, integer, uuid) TO service_role;

INSERT INTO public.app_role_page_permissions (role, page_key, can_view)
SELECT role, 'seating', can_view FROM public.app_role_page_permissions WHERE page_key = 'employees'
ON CONFLICT (role, page_key) DO NOTHING;
INSERT INTO public.app_user_page_permissions (user_id, page_key, can_view)
SELECT user_id, 'seating', can_view FROM public.app_user_page_permissions WHERE page_key = 'employees'
ON CONFLICT (user_id, page_key) DO NOTHING;

COMMIT;
