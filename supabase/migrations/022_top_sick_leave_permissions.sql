-- Start the new page with the existing leave dashboard permissions,
-- including explicit per-user restrictions.
INSERT INTO public.app_role_page_permissions (role, page_key, can_view)
SELECT role, 'top_sick_leave', can_view
FROM public.app_role_page_permissions WHERE page_key = 'leave_dashboard'
ON CONFLICT (role, page_key) DO NOTHING;

INSERT INTO public.app_user_page_permissions (user_id, page_key, can_view)
SELECT user_id, 'top_sick_leave', can_view
FROM public.app_user_page_permissions WHERE page_key = 'leave_dashboard'
ON CONFLICT (user_id, page_key) DO NOTHING;
