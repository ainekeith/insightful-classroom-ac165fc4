-- Fresh-project baseline for the owner-managed SCASED backend.
-- Original incremental migrations are retained in ../migration-archive/.
-- Do not apply this baseline on top of the legacy source schema.
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
SET search_path = public, extensions;

-- Source migration: 20251225211028_401dc63a-f52e-4142-b679-400caf962432.sql
-- Create table for registered students
CREATE TABLE public.students (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  student_code TEXT NOT NULL UNIQUE,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  email TEXT,
  face_embedding JSONB,
  face_image_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create table for classroom sessions
CREATE TABLE public.sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_name TEXT NOT NULL,
  course_name TEXT,
  instructor_name TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'completed')),
  started_at TIMESTAMP WITH TIME ZONE,
  ended_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create table for attendance logs
CREATE TABLE public.attendance (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  marked_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  confidence_score REAL,
  UNIQUE(session_id, student_id)
);

-- Create table for emotion logs
CREATE TABLE public.emotion_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  student_id UUID REFERENCES public.students(id) ON DELETE SET NULL,
  emotion TEXT NOT NULL CHECK (emotion IN ('engagement', 'confusion', 'boredom', 'frustration')),
  confidence REAL NOT NULL,
  timestamp TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  face_image_url TEXT
);

-- Create indexes for better query performance
CREATE INDEX idx_attendance_session ON public.attendance(session_id);
CREATE INDEX idx_attendance_student ON public.attendance(student_id);
CREATE INDEX idx_emotion_logs_session ON public.emotion_logs(session_id);
CREATE INDEX idx_emotion_logs_timestamp ON public.emotion_logs(timestamp);
CREATE INDEX idx_emotion_logs_student ON public.emotion_logs(student_id);
CREATE INDEX idx_sessions_status ON public.sessions(status);

-- Enable Row Level Security
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emotion_logs ENABLE ROW LEVEL SECURITY;

-- Create policies for public read access (for demo/research purposes)
CREATE POLICY "Allow public read access on students" ON public.students FOR SELECT USING (true);
CREATE POLICY "Allow public insert on students" ON public.students FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on students" ON public.students FOR UPDATE USING (true);
CREATE POLICY "Allow public delete on students" ON public.students FOR DELETE USING (true);

CREATE POLICY "Allow public read access on sessions" ON public.sessions FOR SELECT USING (true);
CREATE POLICY "Allow public insert on sessions" ON public.sessions FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on sessions" ON public.sessions FOR UPDATE USING (true);
CREATE POLICY "Allow public delete on sessions" ON public.sessions FOR DELETE USING (true);

CREATE POLICY "Allow public read access on attendance" ON public.attendance FOR SELECT USING (true);
CREATE POLICY "Allow public insert on attendance" ON public.attendance FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on attendance" ON public.attendance FOR UPDATE USING (true);

CREATE POLICY "Allow public read access on emotion_logs" ON public.emotion_logs FOR SELECT USING (true);
CREATE POLICY "Allow public insert on emotion_logs" ON public.emotion_logs FOR INSERT WITH CHECK (true);

-- Create storage bucket for face images
INSERT INTO storage.buckets (id, name, public) VALUES ('face-images', 'face-images', true);

-- Create storage policies for face images
CREATE POLICY "Allow public read access on face images" ON storage.objects FOR SELECT USING (bucket_id = 'face-images');
CREATE POLICY "Allow public upload to face images" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'face-images');
CREATE POLICY "Allow public update on face images" ON storage.objects FOR UPDATE USING (bucket_id = 'face-images');
CREATE POLICY "Allow public delete on face images" ON storage.objects FOR DELETE USING (bucket_id = 'face-images');

-- Enable realtime for emotion logs and attendance
ALTER PUBLICATION supabase_realtime ADD TABLE public.emotion_logs;
ALTER PUBLICATION supabase_realtime ADD TABLE public.attendance;
ALTER PUBLICATION supabase_realtime ADD TABLE public.sessions;

-- Create function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create trigger for students table
CREATE TRIGGER update_students_updated_at
  BEFORE UPDATE ON public.students
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Source migration: 20260212121437_d819dcdd-2902-449e-9c7d-731a3da8b207.sql

-- Live Rooms table
CREATE TABLE public.live_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  room_name text UNIQUE NOT NULL,
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'live', 'ended')),
  recording_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.live_rooms ENABLE ROW LEVEL SECURITY;

-- Live Participants table
CREATE TABLE public.live_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.live_rooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('host', 'student')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  left_at timestamptz
);

ALTER TABLE public.live_participants ENABLE ROW LEVEL SECURITY;

-- Chat Messages table
CREATE TABLE public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.live_rooms(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

-- Enable Realtime for chat
ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.live_participants;

-- Profiles table for auth user data
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- User roles table (separate from profiles per security requirements)
CREATE TYPE public.app_role AS ENUM ('admin', 'instructor', 'student');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  UNIQUE (user_id, role)
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Security definer function for role checking
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- Helper: check if user is participant in a room
CREATE OR REPLACE FUNCTION public.is_room_participant(_user_id uuid, _room_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.live_participants
    WHERE user_id = _user_id
      AND room_id = _room_id
  )
$$;

-- Helper: check if user is host of a room
CREATE OR REPLACE FUNCTION public.is_room_host(_user_id uuid, _room_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.live_participants
    WHERE user_id = _user_id
      AND room_id = _room_id
      AND role = 'host'
  )
$$;

-- Trigger to auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, display_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.email));
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Update timestamp trigger for profiles
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- RLS Policies

-- Profiles: users can read all, update own
CREATE POLICY "Anyone can read profiles"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- User Roles: only admins can manage, users can read own
CREATE POLICY "Users can read own roles"
  ON public.user_roles FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can manage roles"
  ON public.user_roles FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Live Rooms: authenticated users can read, hosts can update
CREATE POLICY "Authenticated users can read live rooms"
  ON public.live_rooms FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can create live rooms"
  ON public.live_rooms FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Host can update live room"
  ON public.live_rooms FOR UPDATE
  TO authenticated
  USING (public.is_room_host(auth.uid(), id));

-- Live Participants: participants can read room members, authenticated can join
CREATE POLICY "Read participants of rooms"
  ON public.live_participants FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can join rooms"
  ON public.live_participants FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own participation"
  ON public.live_participants FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

-- Chat Messages: only room participants can read/write
CREATE POLICY "Participants can read chat"
  ON public.chat_messages FOR SELECT
  TO authenticated
  USING (public.is_room_participant(auth.uid(), room_id));

CREATE POLICY "Participants can send chat"
  ON public.chat_messages FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = sender_id AND public.is_room_participant(auth.uid(), room_id));


-- Source migration: 20260213092728_b8aa0c1d-7242-414f-b577-3c14cca2acf3.sql

-- Add unique constraint for upsert in livekit-token edge function
ALTER TABLE public.live_participants ADD CONSTRAINT live_participants_room_user_unique UNIQUE (room_id, user_id);


-- Source migration: 20260213093607_7bd9b669-b78f-4bce-b327-41a24862d719.sql

-- Function to auto-assign instructor role on signup
CREATE OR REPLACE FUNCTION public.assign_default_role()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'instructor')
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;

-- Trigger to assign default role after profile creation
CREATE TRIGGER on_profile_created_assign_role
  AFTER INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_default_role();

-- Function to auto-mark attendance when a student joins a live room
CREATE OR REPLACE FUNCTION public.sync_attendance_on_join()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session_id uuid;
  v_student_id uuid;
BEGIN
  -- Get session_id from the live room
  SELECT session_id INTO v_session_id
  FROM public.live_rooms
  WHERE id = NEW.room_id;

  IF v_session_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Try to find matching student by user email
  SELECT s.id INTO v_student_id
  FROM public.students s
  JOIN auth.users u ON u.email = s.email
  WHERE u.id = NEW.user_id
  LIMIT 1;

  IF v_student_id IS NOT NULL THEN
    INSERT INTO public.attendance (session_id, student_id, confidence_score)
    VALUES (v_session_id, v_student_id, 1.0)
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_participant_join_sync_attendance
  AFTER INSERT ON public.live_participants
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_attendance_on_join();


-- Source migration: 20260309195452_715e75e0-ff31-441d-aa38-4fcad48ab7e9.sql
CREATE TABLE public.session_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  invite_code text NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(16), 'hex'),
  created_by uuid NOT NULL,
  invited_email text,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.session_invites ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can create invites"
  ON public.session_invites FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Authenticated users can read invites"
  ON public.session_invites FOR SELECT TO authenticated
  USING (true);

-- Source migration: 20260319071932_dd84db82-7b2b-466c-9d7f-683798a40db4.sql

CREATE TABLE public.classrooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  department text,
  building text,
  room_number text,
  capacity integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.classrooms ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read on classrooms" ON public.classrooms FOR SELECT TO public USING (true);
CREATE POLICY "Allow public insert on classrooms" ON public.classrooms FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow public update on classrooms" ON public.classrooms FOR UPDATE TO public USING (true);
CREATE POLICY "Allow public delete on classrooms" ON public.classrooms FOR DELETE TO public USING (true);

ALTER TABLE public.sessions ADD COLUMN classroom_id uuid REFERENCES public.classrooms(id) ON DELETE SET NULL;

CREATE TRIGGER update_classrooms_updated_at
  BEFORE UPDATE ON public.classrooms
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


-- Source migration: 20260825064332_936b959e-e341-41ae-b25a-1fb400be2357.sql
CREATE TABLE IF NOT EXISTS public.pending_attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  student_code text,
  source text NOT NULL DEFAULT 'guest_join',
  status text NOT NULL DEFAULT 'pending',
  resolved_student_id uuid REFERENCES public.students(id) ON DELETE SET NULL,
  resolved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.pending_attendance TO authenticated;
GRANT ALL ON public.pending_attendance TO service_role;

ALTER TABLE public.pending_attendance ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated can read pending attendance" ON public.pending_attendance;
CREATE POLICY "Authenticated can read pending attendance"
ON public.pending_attendance FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Authenticated can update pending attendance" ON public.pending_attendance;
CREATE POLICY "Authenticated can update pending attendance"
ON public.pending_attendance FOR UPDATE TO authenticated USING (true);

DROP POLICY IF EXISTS "Authenticated can insert pending attendance" ON public.pending_attendance;
CREATE POLICY "Authenticated can insert pending attendance"
ON public.pending_attendance FOR INSERT TO authenticated WITH CHECK (true);

CREATE INDEX IF NOT EXISTS pending_attendance_session_idx ON public.pending_attendance(session_id, status);

-- Source migration: 20261027090000_institutional_foundation.sql
-- Run on a rehearsed backup first. Legacy unscoped rows are retained but hidden.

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


-- Source migration: 20261027100000_emotion_summary.sql
-- Full-session aggregates stay on the server; the client keeps a bounded recent feed.
CREATE FUNCTION public.session_emotion_summary(target uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE result jsonb;
BEGIN
  IF NOT can_manage_session(target) THEN RAISE EXCEPTION 'Session access denied' USING ERRCODE = '42501'; END IF;
  SELECT jsonb_build_object(
    'distribution', jsonb_build_object(
      'engagement', count(*) FILTER (WHERE emotion = 'engagement'),
      'confusion', count(*) FILTER (WHERE emotion = 'confusion'),
      'boredom', count(*) FILTER (WHERE emotion = 'boredom'),
      'frustration', count(*) FILTER (WHERE emotion = 'frustration')),
    'total', count(*),
    'identifiedLearners', count(DISTINCT student_id),
    'unknownObservations', count(*) FILTER (WHERE student_id IS NULL)
  ) INTO result FROM emotion_logs WHERE session_id = target;
  RETURN result || jsonb_build_object('timeline', COALESCE((
    SELECT jsonb_agg(row_to_json(buckets) ORDER BY buckets.minute) FROM (
      SELECT date_trunc('minute', timestamp) AS minute,
        100.0 * count(*) FILTER (WHERE emotion = 'engagement') / count(*) AS engagement,
        100.0 * count(*) FILTER (WHERE emotion = 'confusion') / count(*) AS confusion,
        100.0 * count(*) FILTER (WHERE emotion = 'boredom') / count(*) AS boredom,
        100.0 * count(*) FILTER (WHERE emotion = 'frustration') / count(*) AS frustration
      FROM emotion_logs WHERE session_id = target GROUP BY date_trunc('minute', timestamp)
    ) buckets
  ), '[]'::jsonb));
END;
$$;
REVOKE ALL ON FUNCTION public.session_emotion_summary(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.session_emotion_summary(uuid) TO authenticated;


-- Source migration: 20261027110000_attendance_review.sql
CREATE TABLE public.attendance_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pending_id uuid NOT NULL REFERENCES public.pending_attendance,
  session_id uuid NOT NULL REFERENCES public.sessions ON DELETE CASCADE,
  actor_id uuid NOT NULL REFERENCES auth.users,
  outcome text NOT NULL CHECK (outcome IN ('approved', 'rejected')),
  student_id uuid REFERENCES public.students ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.attendance_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY review_staff_read ON public.attendance_reviews FOR SELECT TO authenticated USING (can_manage_session(session_id));
CREATE INDEX attendance_reviews_session_idx ON public.attendance_reviews(session_id, created_at DESC);
GRANT SELECT ON public.attendance_reviews TO authenticated;
GRANT ALL ON public.attendance_reviews TO service_role;

DROP POLICY pending_staff ON public.pending_attendance;
CREATE POLICY pending_staff_read ON public.pending_attendance FOR SELECT TO authenticated USING (can_manage_session(session_id));
CREATE POLICY pending_staff_insert ON public.pending_attendance FOR INSERT TO authenticated WITH CHECK (
  can_manage_session(session_id) AND status = 'pending' AND resolved_student_id IS NULL AND resolved_by IS NULL AND resolved_at IS NULL);

CREATE FUNCTION public.resolve_pending_attendance(target uuid, approved boolean, matched_student uuid DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE pending pending_attendance;
BEGIN
  SELECT * INTO pending FROM pending_attendance WHERE id = target FOR UPDATE;
  IF pending.id IS NULL OR NOT can_manage_session(pending.session_id) THEN
    RAISE EXCEPTION 'Review access denied' USING ERRCODE = '42501';
  END IF;
  IF pending.status <> 'pending' THEN RETURN; END IF;
  IF approved THEN
    IF matched_student IS NULL OR NOT EXISTS (
      SELECT 1 FROM students st JOIN sessions se ON se.institution_id = st.institution_id
      WHERE st.id = matched_student AND se.id = pending.session_id
    ) THEN RAISE EXCEPTION 'Student must belong to this institution' USING ERRCODE = '42501'; END IF;
    INSERT INTO attendance(session_id, student_id, confidence_score)
      VALUES (pending.session_id, matched_student, 0) ON CONFLICT (session_id, student_id) DO NOTHING;
  END IF;
  UPDATE pending_attendance SET status = CASE WHEN approved THEN 'approved' ELSE 'rejected' END,
    resolved_student_id = CASE WHEN approved THEN matched_student ELSE NULL END,
    resolved_by = auth.uid(), resolved_at = now() WHERE id = target;
  INSERT INTO attendance_reviews(pending_id, session_id, actor_id, outcome, student_id)
    VALUES (target, pending.session_id, auth.uid(), CASE WHEN approved THEN 'approved' ELSE 'rejected' END,
      CASE WHEN approved THEN matched_student ELSE NULL END);
END;
$$;
REVOKE ALL ON FUNCTION public.resolve_pending_attendance(uuid, boolean, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_pending_attendance(uuid, boolean, uuid) TO authenticated;


-- Source migration: 20261027120000_tenant_invariants.sql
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


-- Source migration: 20261027130000_connection_evidence.sql
-- Signed media-server observations, separate from token issuance and final attendance.
CREATE TABLE public.live_connection_events (
  event_id text PRIMARY KEY,
  session_id uuid NOT NULL REFERENCES public.sessions ON DELETE CASCADE,
  room_sid text NOT NULL,
  participant_identity text,
  participant_sid text,
  event_kind text NOT NULL CHECK (event_kind IN ('participant_joined', 'participant_left', 'room_finished')),
  occurred_at timestamptz NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.live_connection_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY connection_evidence_read ON public.live_connection_events FOR SELECT TO authenticated USING (
  can_manage_session(session_id) OR (participant_identity = auth.uid()::text AND can_access_session(session_id)));
GRANT SELECT ON public.live_connection_events TO authenticated;
GRANT ALL ON public.live_connection_events TO service_role;
CREATE INDEX connection_events_session_idx ON public.live_connection_events(session_id, occurred_at);
CREATE INDEX connection_events_participant_idx ON public.live_connection_events(session_id, participant_sid, occurred_at);
