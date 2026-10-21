-- Keep the JSONB snapshot store accessible only to the server-side Supabase secret role.
-- RLS remains enabled; this removes default PostgREST grants from browser-facing roles.
REVOKE ALL PRIVILEGES ON TABLE public.rotina_magica_app_state FROM PUBLIC;
REVOKE ALL PRIVILEGES ON TABLE public.rotina_magica_app_state FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.rotina_magica_app_state TO service_role;
