CREATE FUNCTION public.protect_tenant_relationships() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.institution_id IS NOT NULL AND NEW.institution_id IS DISTINCT FROM OLD.institution_id THEN
    RAISE EXCEPTION 'Existing records cannot be moved between institutions' USING ERRCODE = '42501';
  END IF;
  IF TG_TABLE_NAME = 'sessions' AND NEW.classroom_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM classrooms WHERE id = NEW.classroom_id AND institution_id = NEW.institution_id
  ) THEN RAISE EXCEPTION 'Classroom must belong to the session institution' USING ERRCODE = '42501'; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER sessions_tenant_check BEFORE INSERT OR UPDATE ON public.sessions
  FOR EACH ROW EXECUTE FUNCTION public.protect_tenant_relationships();
-- Separate trigger functions avoid accessing fields not present on every record type.
CREATE FUNCTION public.prevent_tenant_move() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF OLD.institution_id IS NOT NULL AND NEW.institution_id IS DISTINCT FROM OLD.institution_id THEN
    RAISE EXCEPTION 'Existing records cannot be moved between institutions' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER students_tenant_check BEFORE UPDATE ON public.students
  FOR EACH ROW EXECUTE FUNCTION public.prevent_tenant_move();
CREATE TRIGGER classrooms_tenant_check BEFORE UPDATE ON public.classrooms
  FOR EACH ROW EXECUTE FUNCTION public.prevent_tenant_move();

DROP POLICY "Participants can read chat" ON public.chat_messages;
DROP POLICY "Participants can send chat" ON public.chat_messages;
CREATE POLICY chat_session_read ON public.chat_messages FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM live_rooms r WHERE r.id = room_id AND can_access_session(r.session_id)));
CREATE POLICY chat_session_send ON public.chat_messages FOR INSERT TO authenticated WITH CHECK (
  sender_id = auth.uid() AND length(trim(message)) BETWEEN 1 AND 4000 AND EXISTS (
    SELECT 1 FROM live_rooms r JOIN sessions s ON s.id = r.session_id
    WHERE r.id = room_id AND r.status = 'live' AND s.status = 'active' AND can_access_session(s.id)));
CREATE INDEX chat_room_time_idx ON public.chat_messages(room_id, created_at DESC);
