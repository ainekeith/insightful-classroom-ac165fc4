-- Institutional authority is explicit. Public signup never creates staff rights.
CREATE OR REPLACE FUNCTION public.create_institution(institution_name text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE result uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT (has_role(auth.uid(), 'admin') OR EXISTS (
    SELECT 1 FROM institution_memberships WHERE user_id=auth.uid() AND role='admin'
  )) THEN RAISE EXCEPTION 'An existing administrator must provision institutions' USING ERRCODE='42501'; END IF;
  INSERT INTO institutions(name) VALUES(trim(institution_name)) RETURNING id INTO result;
  INSERT INTO institution_memberships VALUES(result,auth.uid(),'admin');
  RETURN result;
END $$;

CREATE TABLE public.institution_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions ON DELETE CASCADE,
  actor_id uuid, subject_id uuid, action text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.institution_audit ENABLE ROW LEVEL SECURITY;
CREATE POLICY audit_admin_read ON public.institution_audit FOR SELECT TO authenticated
  USING (is_institution_admin(institution_id));
CREATE INDEX institution_audit_time ON public.institution_audit(institution_id,created_at DESC);

CREATE TABLE public.courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), institution_id uuid NOT NULL REFERENCES public.institutions,
  code text NOT NULL CHECK(length(trim(code)) BETWEEN 1 AND 40),
  title text NOT NULL CHECK(length(trim(title)) BETWEEN 2 AND 200),
  created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(institution_id,code)
);
CREATE TABLE public.course_enrollments (
  course_id uuid NOT NULL REFERENCES public.courses ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users ON DELETE CASCADE,
  role text NOT NULL CHECK(role IN ('instructor','student')),
  PRIMARY KEY(course_id,user_id)
);
CREATE INDEX course_enrollments_user ON public.course_enrollments(user_id,course_id);
ALTER TABLE public.sessions ADD COLUMN course_id uuid REFERENCES public.courses;
CREATE INDEX sessions_course ON public.sessions(course_id,created_at DESC);
CREATE TABLE public.timetable_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), course_id uuid NOT NULL REFERENCES public.courses ON DELETE CASCADE,
  session_id uuid UNIQUE REFERENCES public.sessions ON DELETE CASCADE,
  starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL,
  time_zone text NOT NULL DEFAULT 'Africa/Kampala', CHECK(ends_at>starts_at)
);
CREATE INDEX timetable_course_time ON public.timetable_entries(course_id,starts_at);
CREATE FUNCTION public.can_read_course(target uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM courses c WHERE c.id=target AND (
   is_institution_admin(c.institution_id) OR EXISTS(SELECT 1 FROM course_enrollments e
   JOIN institution_memberships m ON m.user_id=e.user_id AND m.institution_id=c.institution_id
   WHERE e.course_id=c.id AND e.user_id=auth.uid())));
$$;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timetable_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY courses_read ON public.courses FOR SELECT TO authenticated USING(can_read_course(id));
CREATE POLICY courses_admin ON public.courses FOR ALL TO authenticated
 USING(is_institution_admin(institution_id)) WITH CHECK(is_institution_admin(institution_id));
CREATE POLICY enrollments_read ON public.course_enrollments FOR SELECT TO authenticated
 USING(can_read_course(course_id));
CREATE POLICY timetable_read ON public.timetable_entries FOR SELECT TO authenticated USING(can_read_course(course_id));
-- Enrollment/timetable writes use audited, validated RPCs, never unrestricted client inserts.

CREATE TABLE public.institution_invitations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), institution_id uuid NOT NULL REFERENCES public.institutions,
 email text NOT NULL CHECK(email=lower(trim(email)) AND position('@' IN email)>1),
 role text NOT NULL CHECK(role IN ('admin','instructor','student')),
 student_id uuid REFERENCES public.students ON DELETE CASCADE,
 token_hash text NOT NULL UNIQUE, expires_at timestamptz NOT NULL DEFAULT now()+interval '7 days',
 accepted_by uuid REFERENCES auth.users, accepted_at timestamptz, revoked_at timestamptz,
 created_by uuid NOT NULL REFERENCES auth.users, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.institution_invitations ENABLE ROW LEVEL SECURITY;
-- Never expose token hashes to browsers; list RPC returns safe fields only.
CREATE INDEX invitations_institution_time ON public.institution_invitations(institution_id,created_at DESC);

CREATE FUNCTION public.institution_members(target uuid)
RETURNS TABLE(user_id uuid,email text,display_name text,role text,student_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT is_institution_admin(target) THEN RAISE EXCEPTION 'Administrator access required' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT m.user_id,u.email,p.display_name,m.role,s.id FROM institution_memberships m
 JOIN auth.users u ON u.id=m.user_id LEFT JOIN profiles p ON p.user_id=m.user_id
 LEFT JOIN students s ON s.user_id=m.user_id AND s.institution_id=m.institution_id
 WHERE m.institution_id=target ORDER BY u.email LIMIT 1000;
END $$;

CREATE FUNCTION public.invite_institution_member(target uuid,member_email text,member_role text,
 member_name text DEFAULT '',student_code text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,extensions AS $$
DECLARE code text; learner uuid; normalized text:=lower(trim(member_email)); invitation uuid;
BEGIN
 IF NOT is_institution_admin(target) THEN RAISE EXCEPTION 'Administrator access required' USING ERRCODE='42501'; END IF;
 IF member_role NOT IN ('admin','instructor','student') OR length(normalized)>254 OR normalized !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
 THEN RAISE EXCEPTION 'Valid email and role required'; END IF;
 IF member_role='student' THEN
   IF length(trim(coalesce(student_code,''))) NOT BETWEEN 1 AND 40 OR length(trim(member_name)) NOT BETWEEN 2 AND 160
     THEN RAISE EXCEPTION 'Learner name and student code required'; END IF;
   SELECT id INTO learner FROM students WHERE institution_id=target AND students.student_code=trim(invite_institution_member.student_code);
   IF learner IS NOT NULL AND EXISTS(SELECT 1 FROM students WHERE id=learner AND (user_id IS NOT NULL OR lower(coalesce(email,''))<>normalized))
     THEN RAISE EXCEPTION 'Student code already belongs to another record'; END IF;
   IF learner IS NULL THEN
     INSERT INTO students(institution_id,student_code,first_name,last_name,email)
     VALUES(target,trim(student_code),split_part(trim(member_name),' ',1),coalesce(nullif(substring(trim(member_name) from position(' ' IN trim(member_name))+1),''),trim(member_name)),normalized)
     RETURNING id INTO learner;
   END IF;
 END IF;
 code:=encode(gen_random_bytes(32),'hex');
 INSERT INTO institution_invitations(institution_id,email,role,student_id,token_hash,created_by)
 VALUES(target,normalized,member_role,learner,encode(digest(code,'sha256'),'hex'),auth.uid()) RETURNING id INTO invitation;
 INSERT INTO institution_audit(institution_id,actor_id,action,details)
 VALUES(target,auth.uid(),'invitation_created',jsonb_build_object('invitation_id',invitation,'role',member_role));
 RETURN jsonb_build_object('id',invitation,'token',code,'email',normalized,'role',member_role);
END $$;

CREATE FUNCTION public.import_institution_roster(target uuid,rows jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE row jsonb; results jsonb:='[]';
BEGIN
 IF NOT is_institution_admin(target) THEN RAISE EXCEPTION 'Administrator access required' USING ERRCODE='42501'; END IF;
 IF jsonb_typeof(rows)<>'array' OR jsonb_array_length(rows) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'Import 1 to 200 rows per batch'; END IF;
 FOR row IN SELECT value FROM jsonb_array_elements(rows) LOOP
  results:=results||jsonb_build_array(invite_institution_member(target,row->>'email',coalesce(row->>'role','student'),coalesce(row->>'name',''),row->>'student_code'));
 END LOOP;
 RETURN results;
END $$;

CREATE FUNCTION public.list_institution_invitations(target uuid) RETURNS TABLE(id uuid,email text,role text,expires_at timestamptz,accepted_at timestamptz,revoked_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT is_institution_admin(target) THEN RAISE EXCEPTION 'Administrator access required' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT i.id,i.email,i.role,i.expires_at,i.accepted_at,i.revoked_at FROM institution_invitations i WHERE i.institution_id=target ORDER BY i.created_at DESC LIMIT 200;
END $$;
CREATE FUNCTION public.revoke_institution_invitation(target uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE tenant uuid;
BEGIN
 SELECT institution_id INTO tenant FROM institution_invitations WHERE id=target;
 IF NOT is_institution_admin(tenant) THEN RAISE EXCEPTION 'Administrator access required' USING ERRCODE='42501'; END IF;
 UPDATE institution_invitations SET revoked_at=now() WHERE id=target;
 INSERT INTO institution_audit(institution_id,actor_id,action,details) VALUES(tenant,auth.uid(),'invitation_revoked',jsonb_build_object('invitation_id',target));
END $$;
CREATE FUNCTION public.accept_institution_invitation(invite_token text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,extensions AS $$
DECLARE invitation institution_invitations; account_email text;
BEGIN
 SELECT lower(email) INTO account_email FROM auth.users WHERE id=auth.uid() AND email_confirmed_at IS NOT NULL;
 IF account_email IS NULL THEN RAISE EXCEPTION 'Verify your email before accepting an invitation' USING ERRCODE='42501'; END IF;
 SELECT * INTO invitation FROM institution_invitations WHERE token_hash=encode(digest(invite_token,'sha256'),'hex') FOR UPDATE;
 IF invitation.id IS NULL OR invitation.revoked_at IS NOT NULL OR invitation.expires_at<=now()
   OR invitation.email<>account_email THEN RAISE EXCEPTION 'Invitation unavailable for this verified account' USING ERRCODE='42501'; END IF;
 IF invitation.accepted_at IS NOT NULL THEN
   IF invitation.accepted_by=auth.uid() THEN RETURN invitation.institution_id; END IF;
   RAISE EXCEPTION 'Invitation already accepted';
 END IF;
 -- Invitations never overwrite an existing role. Only the audited role RPC can do that.
 INSERT INTO institution_memberships(institution_id,user_id,role) VALUES(invitation.institution_id,auth.uid(),invitation.role) ON CONFLICT DO NOTHING;
 IF invitation.student_id IS NOT NULL THEN
   IF EXISTS(SELECT 1 FROM students WHERE id=invitation.student_id AND user_id IS NOT NULL AND user_id<>auth.uid()) THEN RAISE EXCEPTION 'Learner already linked'; END IF;
   UPDATE students SET user_id=auth.uid() WHERE id=invitation.student_id;
 END IF;
 UPDATE institution_invitations SET accepted_at=now(),accepted_by=auth.uid() WHERE id=invitation.id;
 INSERT INTO institution_audit(institution_id,actor_id,subject_id,action,details) VALUES(invitation.institution_id,auth.uid(),auth.uid(),'invitation_accepted',jsonb_build_object('invitation_id',invitation.id));
 RETURN invitation.institution_id;
END $$;

CREATE FUNCTION public.change_institution_member(target uuid,member uuid,new_role text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE old_role text;
BEGIN
 -- Serialize changes so concurrent requests cannot remove both last administrators.
 PERFORM 1 FROM institutions WHERE id=target FOR UPDATE;
 IF NOT is_institution_admin(target) THEN RAISE EXCEPTION 'Administrator access required' USING ERRCODE='42501'; END IF;
 IF new_role IS NOT NULL AND new_role NOT IN ('admin','instructor','student') THEN RAISE EXCEPTION 'Invalid role'; END IF;
 SELECT role INTO old_role FROM institution_memberships WHERE institution_id=target AND user_id=member;
 IF old_role IS NULL THEN RAISE EXCEPTION 'Member unavailable'; END IF;
 IF old_role='admin' AND new_role IS DISTINCT FROM 'admin' AND (SELECT count(*) FROM institution_memberships WHERE institution_id=target AND role='admin')<=1
   THEN RAISE EXCEPTION 'The last institution administrator cannot be removed'; END IF;
 IF new_role='student' AND NOT EXISTS(SELECT 1 FROM students WHERE institution_id=target AND user_id=member)
   THEN RAISE EXCEPTION 'A linked learner record is required'; END IF;
 IF new_role IS DISTINCT FROM old_role THEN
   DELETE FROM session_members WHERE user_id=member AND session_id IN(SELECT id FROM sessions WHERE institution_id=target);
   DELETE FROM course_enrollments WHERE user_id=member AND course_id IN(SELECT id FROM courses WHERE institution_id=target);
 END IF;
 IF new_role IS NULL THEN DELETE FROM institution_memberships WHERE institution_id=target AND user_id=member;
 ELSE UPDATE institution_memberships SET role=new_role WHERE institution_id=target AND user_id=member; END IF;
 INSERT INTO institution_audit(institution_id,actor_id,subject_id,action,details) VALUES(target,auth.uid(),member,'membership_changed',jsonb_build_object('before',old_role,'after',new_role));
END $$;

CREATE FUNCTION public.enroll_course_member(target uuid,member uuid,enrollment_role text,remove_member boolean DEFAULT false) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE tenant uuid; learner uuid; institutional_role text;
BEGIN
 SELECT institution_id INTO tenant FROM courses WHERE id=target;
 IF NOT is_institution_admin(tenant) THEN RAISE EXCEPTION 'Administrator access required' USING ERRCODE='42501'; END IF;
 SELECT role INTO institutional_role FROM institution_memberships WHERE institution_id=tenant AND user_id=member;
 IF institutional_role IS NULL OR enrollment_role NOT IN ('student','instructor') OR (enrollment_role='instructor' AND institutional_role NOT IN ('admin','instructor'))
   OR (enrollment_role='student' AND institutional_role<>'student') THEN RAISE EXCEPTION 'Enrollment must match institutional membership'; END IF;
 SELECT id INTO learner FROM students WHERE institution_id=tenant AND user_id=member;
 IF enrollment_role='student' AND learner IS NULL THEN RAISE EXCEPTION 'Learner record required'; END IF;
 DELETE FROM session_members WHERE user_id=member AND session_id IN(SELECT id FROM sessions WHERE course_id=target);
 IF remove_member THEN DELETE FROM course_enrollments WHERE course_id=target AND user_id=member;
 ELSE
  INSERT INTO course_enrollments VALUES(target,member,enrollment_role) ON CONFLICT(course_id,user_id) DO UPDATE SET role=EXCLUDED.role;
  INSERT INTO session_members(session_id,user_id,student_id,role) SELECT id,member,CASE WHEN enrollment_role='student' THEN learner ELSE NULL END,
    CASE WHEN enrollment_role='student' THEN 'student' ELSE 'host' END FROM sessions WHERE course_id=target ON CONFLICT DO NOTHING;
 END IF;
 INSERT INTO institution_audit(institution_id,actor_id,subject_id,action,details) VALUES(tenant,auth.uid(),member,'course_enrollment_changed',jsonb_build_object('course_id',target,'role',enrollment_role,'removed',remove_member));
END $$;

CREATE FUNCTION public.validate_course_session() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.course_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM courses WHERE id=NEW.course_id AND institution_id=NEW.institution_id)
 THEN RAISE EXCEPTION 'Course must belong to the session institution' USING ERRCODE='42501'; END IF;
 IF TG_OP='UPDATE' AND NEW.course_id IS DISTINCT FROM OLD.course_id THEN RAISE EXCEPTION 'Session course is immutable'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER sessions_course_check BEFORE INSERT OR UPDATE ON public.sessions FOR EACH ROW EXECUTE FUNCTION public.validate_course_session();
CREATE FUNCTION public.populate_course_session() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 INSERT INTO session_members(session_id,user_id,student_id,role)
 SELECT NEW.id,e.user_id,CASE WHEN e.role='student' THEN st.id ELSE NULL END,CASE WHEN e.role='student' THEN 'student' ELSE 'host' END
 FROM course_enrollments e JOIN courses c ON c.id=e.course_id
 JOIN institution_memberships m ON m.institution_id=c.institution_id AND m.user_id=e.user_id
 LEFT JOIN students st ON st.institution_id=c.institution_id AND st.user_id=e.user_id
 WHERE e.course_id=NEW.course_id AND (e.role<>'student' OR st.id IS NOT NULL) ON CONFLICT DO NOTHING;
 RETURN NEW;
END $$;
CREATE TRIGGER z_populate_course_session AFTER INSERT ON public.sessions FOR EACH ROW EXECUTE FUNCTION public.populate_course_session();

CREATE FUNCTION public.schedule_course_class(target uuid,title text,starts timestamptz,ends timestamptz,zone text DEFAULT 'Africa/Kampala') RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE course courses; result uuid;
BEGIN
 SELECT * INTO course FROM courses WHERE id=target;
 IF NOT (is_institution_admin(course.institution_id) OR EXISTS(SELECT 1 FROM course_enrollments e JOIN institution_memberships m
 ON m.institution_id=course.institution_id AND m.user_id=e.user_id WHERE e.course_id=target AND e.user_id=auth.uid() AND e.role='instructor' AND m.role IN('admin','instructor')))
 THEN RAISE EXCEPTION 'Assigned instructor or administrator required' USING ERRCODE='42501'; END IF;
 IF ends<=starts OR length(trim(title)) NOT BETWEEN 2 AND 200 OR NOT EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=zone) THEN RAISE EXCEPTION 'Valid title, time range and time zone required'; END IF;
 INSERT INTO sessions(institution_id,course_id,session_name,course_name,created_by) VALUES(course.institution_id,target,trim(title),course.title,auth.uid()) RETURNING id INTO result;
 INSERT INTO timetable_entries(course_id,session_id,starts_at,ends_at,time_zone) VALUES(target,result,starts,ends,zone);
 INSERT INTO institution_audit(institution_id,actor_id,action,details) VALUES(course.institution_id,auth.uid(),'class_scheduled',jsonb_build_object('session_id',result,'course_id',target));
 RETURN result;
END $$;

CREATE TABLE public.biometric_preferences (
 student_id uuid PRIMARY KEY REFERENCES public.students ON DELETE CASCADE,
 institution_id uuid NOT NULL REFERENCES public.institutions,
 allowed boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.privacy_deletion_jobs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), institution_id uuid NOT NULL REFERENCES public.institutions,
 requested_by uuid NOT NULL, object_path text NOT NULL, completed_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.biometric_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.privacy_deletion_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY preferences_read ON public.biometric_preferences FOR SELECT TO authenticated USING (
 is_institution_staff(institution_id) OR EXISTS(SELECT 1 FROM students s WHERE s.id=student_id AND s.user_id=auth.uid()));
CREATE POLICY deletion_jobs_read ON public.privacy_deletion_jobs FOR SELECT TO authenticated USING(requested_by=auth.uid() OR is_institution_admin(institution_id));
CREATE UNIQUE INDEX pending_image_deletion ON public.privacy_deletion_jobs(institution_id,object_path) WHERE completed_at IS NULL;

CREATE FUNCTION public.my_learning_record(target uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE learner students;
BEGIN
 SELECT * INTO learner FROM students WHERE institution_id=target AND user_id=auth.uid();
 IF learner.id IS NULL OR NOT EXISTS(SELECT 1 FROM institution_memberships WHERE institution_id=target AND user_id=auth.uid()) THEN RETURN NULL; END IF;
 RETURN jsonb_build_object('student_id',learner.id,'student_code',learner.student_code,'name',learner.first_name||' '||learner.last_name,
 'biometric_allowed',coalesce((SELECT allowed FROM biometric_preferences WHERE student_id=learner.id),false),
 'attendance',(SELECT coalesce(jsonb_agg(jsonb_build_object('session_id',a.session_id,'session_name',s.session_name,'marked_at',a.marked_at)),'[]') FROM attendance a JOIN sessions s ON s.id=a.session_id WHERE a.student_id=learner.id AND s.institution_id=target));
END $$;

CREATE FUNCTION public.enforce_biometric_preference() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.face_image_url IS NOT NULL AND NEW.face_image_url NOT LIKE 'enrollments/'||NEW.id::text||'-%'
   AND (TG_OP='INSERT' OR NEW.face_image_url IS DISTINCT FROM OLD.face_image_url)
 THEN RAISE EXCEPTION 'Private enrollment path must belong to this learner' USING ERRCODE='42501'; END IF;
 IF (NEW.face_embedding IS NOT NULL OR NEW.face_image_url IS NOT NULL) AND
   (TG_OP='INSERT' OR NEW.face_embedding IS DISTINCT FROM OLD.face_embedding OR NEW.face_image_url IS DISTINCT FROM OLD.face_image_url)
   AND NOT EXISTS(SELECT 1 FROM biometric_preferences WHERE student_id=NEW.id AND institution_id=NEW.institution_id AND allowed)
 THEN RAISE EXCEPTION 'The linked learner must opt in before biometric enrollment' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER student_biometric_consent BEFORE INSERT OR UPDATE ON public.students FOR EACH ROW EXECUTE FUNCTION public.enforce_biometric_preference();
DROP POLICY face_images_staff ON storage.objects;
CREATE POLICY face_images_staff_read ON storage.objects FOR SELECT TO authenticated USING(
 bucket_id='face-images' AND EXISTS(SELECT 1 FROM public.students s JOIN public.biometric_preferences b ON b.student_id=s.id AND b.allowed
 WHERE name LIKE 'enrollments/'||s.id::text||'-%' AND public.is_institution_staff(s.institution_id)));
CREATE POLICY face_images_staff_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK(
 bucket_id='face-images' AND EXISTS(SELECT 1 FROM public.students s JOIN public.biometric_preferences b ON b.student_id=s.id AND b.allowed
 WHERE name LIKE 'enrollments/'||s.id::text||'-%' AND public.is_institution_staff(s.institution_id)));
CREATE POLICY face_images_staff_delete ON storage.objects FOR DELETE TO authenticated USING(
 bucket_id='face-images' AND EXISTS(SELECT 1 FROM public.students s WHERE name LIKE 'enrollments/'||s.id::text||'-%' AND public.is_institution_staff(s.institution_id)));

CREATE FUNCTION public.set_biometric_preference(target uuid,allow_processing boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE learner students; object_name text;
BEGIN
 SELECT * INTO learner FROM students WHERE institution_id=target AND user_id=auth.uid() FOR UPDATE;
 IF learner.id IS NULL OR NOT EXISTS(SELECT 1 FROM institution_memberships WHERE institution_id=target AND user_id=auth.uid()) THEN RAISE EXCEPTION 'Linked institutional learner required' USING ERRCODE='42501'; END IF;
 INSERT INTO biometric_preferences VALUES(learner.id,target,allow_processing,now()) ON CONFLICT(student_id) DO UPDATE SET allowed=EXCLUDED.allowed,updated_at=now();
 IF NOT allow_processing THEN
   INSERT INTO privacy_deletion_jobs(institution_id,requested_by,object_path)
   SELECT target,auth.uid(),name FROM storage.objects WHERE bucket_id='face-images' AND name LIKE 'enrollments/'||learner.id::text||'-%'
   ON CONFLICT DO NOTHING;
   -- Derive deletion targets from the stored record, never a browser-supplied path.
   object_name:=learner.face_image_url;
   IF object_name LIKE 'enrollments/'||learner.id::text||'-%' THEN
     IF position('/face-images/' IN object_name)>0 THEN object_name:=split_part(object_name,'/face-images/',2); END IF;
     object_name:=split_part(object_name,'?',1);
     INSERT INTO privacy_deletion_jobs(institution_id,requested_by,object_path) VALUES(target,auth.uid(),object_name) ON CONFLICT DO NOTHING;
   END IF;
   UPDATE students SET face_embedding=NULL,face_image_url=NULL WHERE id=learner.id;
 END IF;
 INSERT INTO institution_audit(institution_id,actor_id,subject_id,action,details) VALUES(target,auth.uid(),auth.uid(),'biometric_preference_changed',jsonb_build_object('allowed',allow_processing,'manual_attendance_available',true));
END $$;

CREATE TABLE public.institution_privacy_policy (
 institution_id uuid PRIMARY KEY REFERENCES public.institutions,
 retention_enabled boolean NOT NULL DEFAULT false,
 expression_retention_days integer NOT NULL DEFAULT 90 CHECK(expression_retention_days BETWEEN 7 AND 3650)
);
ALTER TABLE public.institution_privacy_policy ENABLE ROW LEVEL SECURITY;
CREATE POLICY privacy_policy_read ON public.institution_privacy_policy FOR SELECT TO authenticated USING (
 EXISTS(SELECT 1 FROM institution_memberships WHERE institution_id=institution_privacy_policy.institution_id AND user_id=auth.uid()));
CREATE POLICY privacy_policy_admin ON public.institution_privacy_policy FOR ALL TO authenticated USING(is_institution_admin(institution_id)) WITH CHECK(is_institution_admin(institution_id));
CREATE FUNCTION public.apply_institution_retention(target uuid) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE removed integer; days integer;
BEGIN
 IF NOT is_institution_admin(target) THEN RAISE EXCEPTION 'Administrator access required' USING ERRCODE='42501'; END IF;
 SELECT expression_retention_days INTO days FROM institution_privacy_policy WHERE institution_id=target AND retention_enabled;
 IF days IS NULL THEN RAISE EXCEPTION 'Enable and save a retention policy first'; END IF;
 DELETE FROM emotion_logs e USING sessions s WHERE s.id=e.session_id AND s.institution_id=target AND e.timestamp<now()-make_interval(days=>days);
 GET DIAGNOSTICS removed=ROW_COUNT;
 INSERT INTO institution_audit(institution_id,actor_id,action,details) VALUES(target,auth.uid(),'expression_retention_applied',jsonb_build_object('deleted_rows',removed,'days',days));
 RETURN removed;
END $$;

-- Match the hosted default-grant hardening: internal routines remain server-only.
DO $$ DECLARE routine record; BEGIN
 FOR routine IN SELECT p.oid::regprocedure signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.prosecdef LOOP
 EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated',routine.signature);
 EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role',routine.signature);
 END LOOP;
END $$;
GRANT EXECUTE ON FUNCTION public.create_institution(text),public.my_institutions(),public.default_institution_id(),
 public.is_institution_staff(uuid),public.is_institution_admin(uuid),public.can_manage_session(uuid),public.can_access_session(uuid),
 public.has_role(uuid,public.app_role),public.is_room_host(uuid,uuid),public.is_room_participant(uuid,uuid),
 public.resolve_pending_attendance(uuid,boolean,uuid),public.session_emotion_summary(uuid),public.can_read_course(uuid),
 public.institution_members(uuid),public.invite_institution_member(uuid,text,text,text,text),public.import_institution_roster(uuid,jsonb),
 public.list_institution_invitations(uuid),public.revoke_institution_invitation(uuid),public.accept_institution_invitation(text),
 public.change_institution_member(uuid,uuid,text),public.enroll_course_member(uuid,uuid,text,boolean),
 public.schedule_course_class(uuid,text,timestamptz,timestamptz,text),public.my_learning_record(uuid),
 public.set_biometric_preference(uuid,boolean),public.apply_institution_retention(uuid) TO authenticated;
