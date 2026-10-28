CREATE OR REPLACE FUNCTION public.validate_course_session() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.course_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM courses WHERE id=NEW.course_id AND institution_id=NEW.institution_id)
 THEN RAISE EXCEPTION 'Course must belong to the session institution' USING ERRCODE='42501'; END IF;
 IF TG_OP='UPDATE' AND NEW.course_id IS DISTINCT FROM OLD.course_id THEN RAISE EXCEPTION 'Session course is immutable'; END IF;
 IF NEW.course_id IS NOT NULL AND auth.uid() IS NOT NULL AND NOT is_institution_admin(NEW.institution_id) AND NOT EXISTS(
 SELECT 1 FROM course_enrollments e JOIN institution_memberships m ON m.user_id=e.user_id AND m.institution_id=NEW.institution_id
 WHERE e.course_id=NEW.course_id AND e.user_id=auth.uid() AND e.role='instructor' AND m.role IN('admin','instructor'))
 THEN RAISE EXCEPTION 'Only assigned instructors can create or change course sessions' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER courses_tenant_immutable BEFORE UPDATE ON public.courses FOR EACH ROW EXECUTE FUNCTION public.prevent_tenant_move();
CREATE OR REPLACE FUNCTION public.can_manage_session(target uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM sessions s WHERE s.id=target AND (
  is_institution_admin(s.institution_id) OR (is_institution_staff(s.institution_id) AND (
   (s.course_id IS NULL AND (s.created_by=auth.uid() OR EXISTS(SELECT 1 FROM session_members m WHERE m.session_id=s.id AND m.user_id=auth.uid() AND m.role='host')))
   OR (s.course_id IS NOT NULL AND EXISTS(SELECT 1 FROM course_enrollments e WHERE e.course_id=s.course_id AND e.user_id=auth.uid() AND e.role='instructor'))))));
$$;

CREATE FUNCTION public.revoke_pending_member_invites() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 UPDATE institution_invitations SET revoked_at=coalesce(revoked_at,now())
 WHERE institution_id=OLD.institution_id AND email=(SELECT lower(email) FROM auth.users WHERE id=OLD.user_id)
 AND accepted_at IS NULL;
 IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $$;
CREATE TRIGGER membership_invites_revoke AFTER DELETE OR UPDATE OF role ON public.institution_memberships
 FOR EACH ROW EXECUTE FUNCTION public.revoke_pending_member_invites();
REVOKE ALL ON FUNCTION public.validate_course_session(),public.revoke_pending_member_invites() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.validate_course_session(),public.revoke_pending_member_invites() TO service_role;
