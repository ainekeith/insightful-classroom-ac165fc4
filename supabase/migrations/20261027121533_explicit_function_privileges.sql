-- Hosted Supabase grants EXECUTE to anon/authenticated through default privileges.
-- Revoking PUBLIC alone is insufficient: reset explicit grants as well.
DO $$ DECLARE routine record; BEGIN
  FOR routine IN
    SELECT p.oid::regprocedure AS signature FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prosecdef
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', routine.signature);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', routine.signature);
  END LOOP;
END $$;

-- These authenticated RPCs and RLS helpers enforce the caller's own identity.
GRANT EXECUTE ON FUNCTION public.create_institution(text), public.my_institutions(),
  public.default_institution_id(), public.is_institution_staff(uuid),
  public.is_institution_admin(uuid), public.can_manage_session(uuid),
  public.can_access_session(uuid), public.has_role(uuid, public.app_role),
  public.is_room_host(uuid, uuid), public.is_room_participant(uuid, uuid),
  public.resolve_pending_attendance(uuid, boolean, uuid),
  public.session_emotion_summary(uuid) TO authenticated;

-- Removed legacy triggers must not remain a callable privilege/bootstrap path.
DROP FUNCTION public.assign_default_role();
DROP FUNCTION public.sync_attendance_on_join();

CREATE POLICY rate_limits_service_only ON public.analysis_rate_limits
  FOR ALL TO service_role USING (true) WITH CHECK (true);
