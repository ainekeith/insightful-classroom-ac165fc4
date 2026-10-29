\set ON_ERROR_STOP on
BEGIN;
INSERT INTO auth.users(id,email,email_confirmed_at) VALUES
 ('10000000-0000-4000-8000-000000000001','owner-a@test.example',now()),
 ('10000000-0000-4000-8000-000000000002','teacher-a@test.example',now()),
 ('10000000-0000-4000-8000-000000000003','learner-a@test.example',now()),
 ('10000000-0000-4000-8000-000000000004','owner-b@test.example',now()),
 ('10000000-0000-4000-8000-000000000005','pending@test.example',NULL),
 ('10000000-0000-4000-8000-000000000006','unassigned@test.example',now());
INSERT INTO institutions(name) VALUES('Admin acceptance A') RETURNING id AS tenant_a \gset
INSERT INTO institutions(name) VALUES('Admin acceptance B') RETURNING id AS tenant_b \gset
INSERT INTO institution_memberships VALUES
 (:'tenant_a','10000000-0000-4000-8000-000000000001','admin'),
 (:'tenant_b','10000000-0000-4000-8000-000000000004','admin'),
 (:'tenant_a','10000000-0000-4000-8000-000000000006','instructor');
SELECT set_config('test.tenant_a',:'tenant_a',true),set_config('test.tenant_b',:'tenant_b',true);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',true);
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM institution_memberships) THEN RAISE EXCEPTION 'Public signup received membership'; END IF;
 BEGIN PERFORM create_institution('Escalation'); RAISE EXCEPTION 'Public signup became administrator'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
SELECT invite_institution_member(:'tenant_a','teacher-a@test.example','instructor')->>'token' AS teacher_token \gset
SELECT invite_institution_member(:'tenant_a','learner-a@test.example','student','Learner A','A-001')->>'token' AS student_token \gset
SELECT set_config('test.teacher_token',:'teacher_token',true);
INSERT INTO courses(institution_id,code,title) VALUES(:'tenant_a','A101','A course') RETURNING id AS course_a \gset
SELECT set_config('test.course_a',:'course_a',true);
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000006',true);
DO $$ BEGIN
 BEGIN INSERT INTO sessions(institution_id,course_id,session_name) VALUES(current_setting('test.tenant_a')::uuid,current_setting('test.course_a')::uuid,'Unauthorized course class');
 RAISE EXCEPTION 'Unassigned instructor created a course class'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000004',true);
INSERT INTO courses(institution_id,code,title) VALUES(:'tenant_b','B101','Private B course');
INSERT INTO sessions(institution_id,session_name) VALUES(:'tenant_b','B private class') RETURNING id AS session_b \gset
INSERT INTO emotion_logs(session_id,emotion,confidence,timestamp) VALUES(:'session_b','confusion',.8,now()-interval '30 days');
SELECT set_config('test.session_b',:'session_b',true);
DO $$ BEGIN
 BEGIN PERFORM institution_members(current_setting('test.tenant_a')::uuid); RAISE EXCEPTION 'Cross-tenant membership read'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM accept_institution_invitation(current_setting('test.teacher_token')); RAISE EXCEPTION 'Wrong email accepted invitation'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
SELECT accept_institution_invitation(:'teacher_token');
DO $$ BEGIN
 BEGIN PERFORM change_institution_member(current_setting('test.tenant_a')::uuid,auth.uid(),'admin'); RAISE EXCEPTION 'Instructor escalated'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
SELECT accept_institution_invitation(:'student_token');
SELECT accept_institution_invitation(:'student_token'); -- Idempotent; no role promotion.
SELECT set_biometric_preference(:'tenant_a',true);
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
UPDATE students SET face_embedding='[0.1,0.2]',face_image_url='enrollments/'||id::text||'-test.jpg' WHERE institution_id=:'tenant_a' AND student_code='A-001';
INSERT INTO storage.objects(bucket_id,name) SELECT 'face-images','enrollments/'||id::text||'-test.jpg' FROM students WHERE institution_id=:'tenant_a' AND student_code='A-001';
SELECT enroll_course_member(:'course_a','10000000-0000-4000-8000-000000000002','instructor');
SELECT enroll_course_member(:'course_a','10000000-0000-4000-8000-000000000003','student');
DO $$ DECLARE denied boolean:=false; BEGIN
 BEGIN PERFORM change_institution_member(current_setting('test.tenant_a')::uuid,auth.uid(),NULL); EXCEPTION WHEN raise_exception THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION 'Last administrator removed'; END IF;
END $$;
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
SELECT schedule_course_class(:'course_a','Scheduled A',now()+interval '1 hour',now()+interval '2 hours') AS session_a \gset
SELECT set_config('test.session_a',:'session_a',true);
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
DO $$ BEGIN
 IF (SELECT count(*) FROM courses)<>1 OR (SELECT count(*) FROM timetable_entries)<>1 THEN RAISE EXCEPTION 'Course/timetable isolation failed'; END IF;
 IF NOT can_access_session(current_setting('test.session_a')::uuid) THEN RAISE EXCEPTION 'Enrolled learner cannot join'; END IF;
 BEGIN PERFORM change_institution_member(current_setting('test.tenant_a')::uuid,auth.uid(),'admin'); RAISE EXCEPTION 'Student escalated'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 IF my_learning_record(current_setting('test.tenant_b')::uuid) IS NOT NULL THEN RAISE EXCEPTION 'Cross-tenant learner record exposed'; END IF;
END $$;
SELECT set_biometric_preference(:'tenant_a',false);
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
SELECT invite_institution_member(:'tenant_a','learner-a@test.example','instructor')->>'token' AS stale_invite \gset
SELECT set_config('test.stale_invite',:'stale_invite',true);
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM students WHERE institution_id=current_setting('test.tenant_a')::uuid AND face_embedding IS NOT NULL) THEN RAISE EXCEPTION 'Withdrawal retained biometric descriptor'; END IF;
 IF (SELECT count(*) FROM privacy_deletion_jobs)<>1 THEN RAISE EXCEPTION 'Withdrawal did not queue image deletion'; END IF;
 IF EXISTS(SELECT 1 FROM institution_audit WHERE institution_id=current_setting('test.tenant_b')::uuid) THEN RAISE EXCEPTION 'Cross-tenant audit exposure'; END IF;
 BEGIN UPDATE students SET face_embedding='[0.2]' WHERE institution_id=current_setting('test.tenant_a')::uuid; RAISE EXCEPTION 'Biometrics saved without consent'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT change_institution_member(:'tenant_a','10000000-0000-4000-8000-000000000003',NULL);
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
DO $$ BEGIN
 IF can_access_session(current_setting('test.session_a')::uuid) OR EXISTS(SELECT 1 FROM courses) OR EXISTS(SELECT 1 FROM timetable_entries) THEN RAISE EXCEPTION 'Revoked learner retained access'; END IF;
 BEGIN PERFORM accept_institution_invitation(current_setting('test.stale_invite'));RAISE EXCEPTION 'Revoked member reused an older pending invitation';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $$;
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
DO $$ DECLARE rejected boolean:=false; BEGIN
 BEGIN PERFORM import_institution_roster(current_setting('test.tenant_a')::uuid,
 '[{"email":"atomic@test.example","name":"Atomic Learner","student_code":"A-atomic","role":"student"},{"email":"invalid","name":"Bad","student_code":"A-bad","role":"student"}]');
 EXCEPTION WHEN raise_exception THEN rejected:=true;END;
 IF NOT rejected OR EXISTS(SELECT 1 FROM students WHERE student_code='A-atomic') THEN RAISE EXCEPTION 'Roster import did not roll back atomically';END IF;
END $$;
INSERT INTO emotion_logs(session_id,emotion,confidence,timestamp) VALUES
 (:'session_a','confusion',.8,now()-interval '30 days'),(:'session_a','engagement',.8,now());
INSERT INTO institution_privacy_policy VALUES(:'tenant_a',true,7);
SELECT apply_institution_retention(:'tenant_a');
DO $$ BEGIN
 IF (SELECT count(*) FROM emotion_logs WHERE session_id=current_setting('test.session_a')::uuid)<>1 THEN RAISE EXCEPTION 'Retention removed recent observations'; END IF;
END $$;
RESET ROLE;
DO $$ BEGIN
 IF (SELECT count(*) FROM emotion_logs WHERE session_id=current_setting('test.session_b')::uuid)<>1 THEN RAISE EXCEPTION 'Retention crossed institution boundaries'; END IF;
 IF NOT EXISTS(SELECT 1 FROM institution_audit WHERE action='membership_changed') THEN RAISE EXCEPTION 'Role change was not audited'; END IF;
 IF EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.prosecdef AND has_function_privilege('anon',p.oid,'execute')) THEN RAISE EXCEPTION 'Anonymous security-definer grant'; END IF;
END $$;
ROLLBACK;
\echo Institutional administration acceptance passed.
