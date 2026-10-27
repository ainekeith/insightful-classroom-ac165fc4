-- Run on a rehearsed backup first. Legacy unscoped rows are retained but hidden.
BEGIN;

CREATE TABLE public.institutions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 2 AND 160),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.institution_memberships (
  institution_id uuid NOT NULL REFERENCES public.institutions ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('admin', 'instructor', 'student')),
  PRIMARY KEY (institution_id, user_id)
);
CREATE INDEX institution_memberships_user_idx ON public.institution_memberships(user_id, institution_id);
ALTER TABLE public.institutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institution_memberships ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.is_institution_staff(target uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM institution_memberships
    WHERE institution_id = target AND user_id = auth.uid() AND role IN ('admin', 'instructor'));
$$;
CREATE FUNCTION public.is_institution_admin(target uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM institution_memberships
    WHERE institution_id = target AND user_id = auth.uid() AND role = 'admin');
$$;
-- Safe default only for users belonging to exactly one institution.
CREATE FUNCTION public.default_institution_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN count(*) = 1 THEN (array_agg(institution_id))[1] ELSE NULL END
  FROM institution_memberships WHERE user_id = auth.uid();
$$;
CREATE FUNCTION public.create_institution(institution_name text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE result uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  INSERT INTO institutions(name) VALUES (trim(institution_name)) RETURNING id INTO result;
  INSERT INTO institution_memberships VALUES (result, auth.uid(), 'admin');
  RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.create_institution(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_institution(text) TO authenticated;
CREATE FUNCTION public.my_institutions() RETURNS TABLE(id uuid, name text, role text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT i.id, i.name, m.role FROM institutions i JOIN institution_memberships m
    ON m.institution_id = i.id WHERE m.user_id = auth.uid() ORDER BY i.created_at;
$$;
REVOKE ALL ON FUNCTION public.my_institutions() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.my_institutions() TO authenticated;

ALTER TABLE public.students ADD COLUMN institution_id uuid REFERENCES public.institutions
  DEFAULT public.default_institution_id();
ALTER TABLE public.students ADD COLUMN user_id uuid REFERENCES auth.users ON DELETE SET NULL;
CREATE UNIQUE INDEX students_institution_user_idx ON public.students(institution_id, user_id) WHERE user_id IS NOT NULL;
ALTER TABLE public.students DROP CONSTRAINT students_student_code_key;
ALTER TABLE public.students ADD UNIQUE (institution_id, student_code);
ALTER TABLE public.sessions ADD COLUMN institution_id uuid REFERENCES public.institutions
  DEFAULT public.default_institution_id();
ALTER TABLE public.sessions ADD COLUMN created_by uuid REFERENCES auth.users DEFAULT auth.uid();
ALTER TABLE public.classrooms ADD COLUMN institution_id uuid REFERENCES public.institutions
  DEFAULT public.default_institution_id();

CREATE TABLE public.session_members (
  session_id uuid NOT NULL REFERENCES public.sessions ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users ON DELETE CASCADE,
  student_id uuid REFERENCES public.students ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('host', 'student')),
  PRIMARY KEY(session_id, user_id),
  UNIQUE(session_id, student_id),
  CHECK (role <> 'student' OR student_id IS NOT NULL)
);
ALTER TABLE public.session_members ENABLE ROW LEVEL SECURITY;
CREATE INDEX session_members_user_idx ON public.session_members(user_id, session_id);
CREATE FUNCTION public.can_manage_session(target uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM sessions s WHERE s.id = target AND (
    is_institution_admin(s.institution_id) OR (s.created_by = auth.uid() AND is_institution_staff(s.institution_id)) OR EXISTS (
      SELECT 1 FROM session_members m WHERE m.session_id = s.id
        AND m.user_id = auth.uid() AND m.role = 'host'
        AND is_institution_staff(s.institution_id)
    )));
$$;
CREATE FUNCTION public.can_access_session(target uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT can_manage_session(target) OR EXISTS (
    SELECT 1 FROM session_members m JOIN sessions s ON s.id = m.session_id
    JOIN institution_memberships i ON i.institution_id = s.institution_id AND i.user_id = m.user_id
    WHERE m.session_id = target AND m.user_id = auth.uid());
$$;

-- Enforce tenant consistency at write time, not only in the UI.
CREATE FUNCTION public.validate_session_member() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE tenant uuid;
BEGIN
  SELECT institution_id INTO tenant FROM sessions WHERE id = NEW.session_id;
  IF tenant IS NULL OR NOT EXISTS (SELECT 1 FROM institution_memberships
      WHERE institution_id = tenant AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'Participant must belong to the institution' USING ERRCODE = '42501';
  END IF;
  IF NEW.role = 'host' AND NOT EXISTS (SELECT 1 FROM institution_memberships
      WHERE institution_id = tenant AND user_id = NEW.user_id AND role IN ('admin', 'instructor')) THEN
    RAISE EXCEPTION 'Host must be institutional staff' USING ERRCODE = '42501';
  END IF;
  IF NEW.student_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM students
      WHERE id = NEW.student_id AND institution_id = tenant AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'Student identity must match the institutional account' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER validate_session_member BEFORE INSERT OR UPDATE ON public.session_members
  FOR EACH ROW EXECUTE FUNCTION public.validate_session_member();

-- Existing automatic grants/attendance are not proof of institutional authority or presence.
DROP TRIGGER IF EXISTS on_profile_created_assign_role ON public.profiles;
DROP TRIGGER IF EXISTS on_participant_join_sync_attendance ON public.live_participants;

-- Replace all legacy demo policies on sensitive application tables.
DO $$ DECLARE p record; BEGIN
  FOR p IN SELECT tablename, policyname FROM pg_policies WHERE schemaname = 'public'
    AND tablename IN ('students', 'sessions', 'classrooms', 'attendance', 'emotion_logs',
      'live_rooms', 'live_participants', 'session_invites', 'pending_attendance', 'profiles')
  LOOP EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, p.tablename); END LOOP;
END $$;

CREATE POLICY institution_read ON public.institutions FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM institution_memberships m WHERE m.institution_id = id AND m.user_id = auth.uid()));
CREATE POLICY memberships_read ON public.institution_memberships FOR SELECT TO authenticated USING (
  user_id = auth.uid() OR is_institution_staff(institution_id));
-- Membership administration is deliberately server/operator-only until audited UI is implemented.
CREATE POLICY students_staff ON public.students FOR ALL TO authenticated
  USING (is_institution_staff(institution_id)) WITH CHECK (is_institution_staff(institution_id));
-- Do not expose students' biometric columns to learners; identity is resolved by server functions.
CREATE POLICY classrooms_staff ON public.classrooms FOR ALL TO authenticated
  USING (is_institution_staff(institution_id)) WITH CHECK (is_institution_staff(institution_id));
CREATE POLICY sessions_read ON public.sessions FOR SELECT TO authenticated USING (
  can_access_session(id) OR (created_by = auth.uid() AND is_institution_staff(institution_id)));
CREATE POLICY sessions_create ON public.sessions FOR INSERT TO authenticated
  WITH CHECK (is_institution_staff(institution_id) AND created_by = auth.uid());
CREATE POLICY sessions_update ON public.sessions FOR UPDATE TO authenticated USING (can_manage_session(id))
  WITH CHECK (can_manage_session(id) AND is_institution_staff(institution_id));
CREATE POLICY sessions_delete ON public.sessions FOR DELETE TO authenticated USING (can_manage_session(id));
CREATE POLICY session_members_read ON public.session_members FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR can_manage_session(session_id));
CREATE POLICY session_members_manage ON public.session_members FOR ALL TO authenticated
  USING (can_manage_session(session_id)) WITH CHECK (can_manage_session(session_id));

CREATE FUNCTION public.assign_session_creator() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    INSERT INTO session_members(session_id, user_id, role) VALUES (NEW.id, auth.uid(), 'host');
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER assign_session_creator AFTER INSERT ON public.sessions
  FOR EACH ROW EXECUTE FUNCTION public.assign_session_creator();

CREATE POLICY attendance_read ON public.attendance FOR SELECT TO authenticated USING (
  can_manage_session(session_id) OR EXISTS (SELECT 1 FROM session_members
    WHERE session_id = attendance.session_id AND user_id = auth.uid() AND student_id = attendance.student_id));
CREATE POLICY attendance_staff ON public.attendance FOR ALL TO authenticated
  USING (can_manage_session(session_id)) WITH CHECK (can_manage_session(session_id) AND EXISTS (
    SELECT 1 FROM students st JOIN sessions se ON se.institution_id = st.institution_id
    WHERE st.id = student_id AND se.id = session_id));
CREATE POLICY emotion_staff_read ON public.emotion_logs FOR SELECT TO authenticated USING (can_manage_session(session_id));
CREATE POLICY emotion_staff_insert ON public.emotion_logs FOR INSERT TO authenticated WITH CHECK (
  can_manage_session(session_id) AND (student_id IS NULL OR EXISTS (
    SELECT 1 FROM students st JOIN sessions se ON se.institution_id = st.institution_id
    WHERE st.id = student_id AND se.id = session_id)));
CREATE POLICY pending_staff ON public.pending_attendance FOR ALL TO authenticated
  USING (can_manage_session(session_id)) WITH CHECK (can_manage_session(session_id));
CREATE POLICY rooms_read ON public.live_rooms FOR SELECT TO authenticated USING (can_access_session(session_id));
-- Room/participant writes only through authorized server functions.
CREATE POLICY participants_read ON public.live_participants FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM live_rooms WHERE id = room_id AND can_access_session(session_id)));
CREATE POLICY invites_staff ON public.session_invites FOR ALL TO authenticated
  USING (can_manage_session(session_id)) WITH CHECK (can_manage_session(session_id) AND created_by = auth.uid());
CREATE POLICY profiles_self_read ON public.profiles FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY profiles_self_update ON public.profiles FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

ALTER TABLE public.session_invites ADD COLUMN revoked_at timestamptz;
ALTER TABLE public.emotion_logs ADD COLUMN participant_identity text;
ALTER TABLE public.emotion_logs ADD COLUMN model_version text;
ALTER TABLE public.emotion_logs ADD COLUMN request_id uuid;
CREATE UNIQUE INDEX emotion_request_idx ON public.emotion_logs(request_id);
CREATE INDEX emotion_session_time_idx ON public.emotion_logs(session_id, timestamp DESC);
CREATE INDEX students_tenant_idx ON public.students(institution_id, last_name);
CREATE INDEX sessions_tenant_idx ON public.sessions(institution_id, created_at DESC);
CREATE INDEX classrooms_tenant_idx ON public.classrooms(institution_id);
CREATE UNIQUE INDEX one_live_room_per_session ON public.live_rooms(session_id);

-- Transactional server-only rate limiting. Shared by all Edge Function instances.
CREATE TABLE public.analysis_rate_limits (
  scope text PRIMARY KEY,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  requests integer NOT NULL DEFAULT 1
);
ALTER TABLE public.analysis_rate_limits ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.consume_analysis_budget(rate_scope text, max_requests integer, window_seconds integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE allowed boolean;
BEGIN
  INSERT INTO analysis_rate_limits AS r(scope) VALUES (rate_scope)
  ON CONFLICT (scope) DO UPDATE SET
    requests = CASE WHEN r.window_started_at < now() - make_interval(secs => window_seconds)
      THEN 1 ELSE r.requests + 1 END,
    window_started_at = CASE WHEN r.window_started_at < now() - make_interval(secs => window_seconds)
      THEN now() ELSE r.window_started_at END
  RETURNING requests <= max_requests INTO allowed;
  RETURN allowed;
END;
$$;
REVOKE ALL ON FUNCTION public.consume_analysis_budget(text, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.consume_analysis_budget(text, integer, integer) TO service_role;

CREATE FUNCTION public.close_class(target uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE sessions SET status = 'completed', ended_at = COALESCE(ended_at, now()) WHERE id = target;
  UPDATE live_rooms SET status = 'ended' WHERE session_id = target;
  UPDATE live_participants SET left_at = COALESCE(left_at, now())
    WHERE room_id IN (SELECT id FROM live_rooms WHERE session_id = target);
  UPDATE session_invites SET revoked_at = COALESCE(revoked_at, now()) WHERE session_id = target;
END;
$$;
REVOKE ALL ON FUNCTION public.close_class(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.close_class(uuid) TO service_role;

UPDATE storage.buckets SET public = false WHERE id = 'face-images';
DO $$ DECLARE p record; BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'
    AND policyname IN ('Allow public read access on face images', 'Allow public upload to face images',
      'Allow public update on face images', 'Allow public delete on face images')
  LOOP EXECUTE format('DROP POLICY %I ON storage.objects', p.policyname); END LOOP;
END $$;
-- Existing enrollment filenames are student-id based; only staff in that tenant can access them.
CREATE POLICY face_images_staff ON storage.objects FOR ALL TO authenticated USING (
  bucket_id = 'face-images' AND EXISTS (SELECT 1 FROM public.students s
    WHERE name LIKE 'enrollments/' || s.id::text || '-%' AND public.is_institution_staff(s.institution_id)))
WITH CHECK (bucket_id = 'face-images' AND EXISTS (SELECT 1 FROM public.students s
    WHERE name LIKE 'enrollments/' || s.id::text || '-%' AND public.is_institution_staff(s.institution_id)));

GRANT SELECT ON public.institutions, public.institution_memberships TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.session_members TO authenticated;
GRANT ALL ON public.institutions, public.institution_memberships, public.session_members,
  public.analysis_rate_limits TO service_role;
COMMIT;
