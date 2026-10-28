\set ON_ERROR_STOP on
BEGIN;
INSERT INTO auth.users(id, email) VALUES
 ('00000000-0000-4000-8000-000000000001', 'teacher-a@example.test'),
 ('00000000-0000-4000-8000-000000000002', 'teacher-b@example.test'),
 ('00000000-0000-4000-8000-000000000003', 'student-a@example.test');
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM user_roles) THEN RAISE EXCEPTION 'Signup still grants a role'; END IF;
END $$;
-- Operators provision administrators; public signup itself has no authority.
INSERT INTO user_roles(user_id,role) VALUES
 ('00000000-0000-4000-8000-000000000001','admin'),
 ('00000000-0000-4000-8000-000000000002','admin');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);
SELECT public.create_institution('Institution A') AS tenant_a \gset
INSERT INTO sessions(session_name, status) VALUES ('A class', 'active') RETURNING id AS session_a \gset
INSERT INTO students(student_code, first_name, last_name) VALUES ('S1', 'Student', 'A') RETURNING id AS student_a \gset
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', true);
SELECT public.create_institution('Institution B') AS tenant_b \gset
INSERT INTO sessions(session_name, status) VALUES ('B class', 'active') RETURNING id AS session_b \gset
INSERT INTO students(student_code, first_name, last_name) VALUES ('S1', 'Student', 'B');
DO $$ BEGIN
  IF (SELECT count(*) FROM students) <> 1 THEN RAISE EXCEPTION 'Cross-tenant student exposure'; END IF;
  IF (SELECT count(*) FROM sessions) <> 1 THEN RAISE EXCEPTION 'Cross-tenant session exposure'; END IF;
END $$;
SELECT set_config('test.session_a', :'session_a', true);
SELECT set_config('test.student_a', :'student_a', true);
DO $$ BEGIN
  BEGIN
    INSERT INTO emotion_logs(session_id, emotion, confidence)
      VALUES (current_setting('test.session_a')::uuid, 'engagement', 0.9);
    RAISE EXCEPTION 'Cross-tenant emotion injection accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    INSERT INTO session_members(session_id, user_id, role)
      VALUES (current_setting('test.session_a')::uuid, auth.uid(), 'host');
    RAISE EXCEPTION 'Host escalation accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
INSERT INTO institution_memberships VALUES (:'tenant_a', '00000000-0000-4000-8000-000000000003', 'student');
UPDATE students SET user_id = '00000000-0000-4000-8000-000000000003' WHERE id = :'student_a';
INSERT INTO session_members VALUES (:'session_a', '00000000-0000-4000-8000-000000000003', :'student_a', 'student');
INSERT INTO attendance(session_id, student_id, confidence_score) VALUES (:'session_a', :'student_a', .9);
INSERT INTO emotion_logs(session_id, student_id, emotion, confidence)
  SELECT :'session_a', :'student_a', 'engagement', .9 FROM generate_series(1, 250);
INSERT INTO live_connection_events(event_id, session_id, room_sid, participant_identity, participant_sid, event_kind, occurred_at)
  VALUES ('event-1', :'session_a', 'room-1', '00000000-0000-4000-8000-000000000003', 'participant-1', 'participant_joined', now());
INSERT INTO live_connection_events(event_id, session_id, room_sid, event_kind, occurred_at)
  VALUES ('event-1', :'session_a', 'room-1', 'room_finished', now()) ON CONFLICT(event_id) DO NOTHING;
INSERT INTO pending_attendance(session_id, display_name) VALUES (:'session_a', 'Review learner') RETURNING id AS pending_a \gset
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);
SELECT set_config('test.pending_a', :'pending_a', true);
DO $$ BEGIN
  IF (session_emotion_summary(current_setting('test.session_a')::uuid)->>'total')::integer <> 250 THEN
    RAISE EXCEPTION 'Server aggregate truncated observations';
  END IF;
END $$;
SELECT resolve_pending_attendance(:'pending_a', true, :'student_a');
SELECT resolve_pending_attendance(:'pending_a', true, :'student_a');
DO $$ BEGIN
  IF (SELECT count(*) FROM attendance_reviews WHERE pending_id = current_setting('test.pending_a')::uuid) <> 1 THEN
    RAISE EXCEPTION 'Review retry created duplicate audit records';
  END IF;
END $$;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000003', true);
DO $$ BEGIN
  IF (SELECT count(*) FROM sessions) <> 1 THEN RAISE EXCEPTION 'Learner cannot see enrolled class'; END IF;
  IF (SELECT count(*) FROM students) <> 0 THEN RAISE EXCEPTION 'Learner can read biometric records'; END IF;
  IF (SELECT count(*) FROM attendance) <> 1 THEN RAISE EXCEPTION 'Learner cannot read own attendance'; END IF;
  IF (SELECT count(*) FROM live_connection_events) <> 1 THEN RAISE EXCEPTION 'Connection evidence duplicate or inaccessible'; END IF;
  BEGIN
    INSERT INTO live_connection_events(event_id, session_id, room_sid, event_kind, occurred_at)
      VALUES ('forged', current_setting('test.session_a')::uuid, 'room-1', 'room_finished', now());
    RAISE EXCEPTION 'Learner can forge connection evidence';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM consume_analysis_budget('forged', 100, 60);
    RAISE EXCEPTION 'Learner can change rate limits';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM close_class(current_setting('test.session_a')::uuid);
    RAISE EXCEPTION 'Learner can close class';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM session_emotion_summary(current_setting('test.session_a')::uuid);
    RAISE EXCEPTION 'Learner can read class emotion summary';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SET LOCAL ROLE anon;
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM students) OR EXISTS(SELECT 1 FROM sessions) OR EXISTS(SELECT 1 FROM attendance)
    OR EXISTS(SELECT 1 FROM emotion_logs) THEN RAISE EXCEPTION 'Anonymous data exposure'; END IF;
  BEGIN
    PERFORM close_class(current_setting('test.session_a')::uuid);
    RAISE EXCEPTION 'Anonymous caller can close class';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM consume_analysis_budget('forged-anon', 100, 60);
    RAISE EXCEPTION 'Anonymous caller can change rate limits';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
DO $$ BEGIN
  IF (SELECT public FROM storage.buckets WHERE id = 'face-images') THEN RAISE EXCEPTION 'Public biometrics bucket'; END IF;
  IF NOT consume_analysis_budget('test-scope', 1, 60) THEN RAISE EXCEPTION 'First request denied'; END IF;
  IF consume_analysis_budget('test-scope', 1, 60) THEN RAISE EXCEPTION 'Limit not enforced'; END IF;
END $$;
DELETE FROM institution_memberships WHERE user_id = '00000000-0000-4000-8000-000000000003';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000003', true);
DO $$ BEGIN
  IF can_access_session(current_setting('test.session_a')::uuid) THEN RAISE EXCEPTION 'Removed member retains classroom access'; END IF;
END $$;
RESET ROLE;
SELECT close_class(:'session_a');
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM sessions WHERE id = current_setting('test.session_a')::uuid AND status <> 'completed') THEN
    RAISE EXCEPTION 'Class not closed';
  END IF;
END $$;
INSERT INTO institutions(name) VALUES ('Imported institution') RETURNING id AS imported_tenant \gset
INSERT INTO institution_owner_claims(institution_id, email) VALUES (:'imported_tenant', 'verified-owner@example.test');
INSERT INTO auth.users(id, email) VALUES ('00000000-0000-4000-8000-000000000004', 'verified-owner@example.test');
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM institution_memberships WHERE user_id = '00000000-0000-4000-8000-000000000004') THEN
    RAISE EXCEPTION 'Unverified email claimed institution';
  END IF;
END $$;
UPDATE auth.users SET email_confirmed_at = now() WHERE id = '00000000-0000-4000-8000-000000000004';
DO $$ BEGIN
  IF (SELECT count(*) FROM institution_memberships WHERE user_id = '00000000-0000-4000-8000-000000000004' AND role='admin') <> 1 THEN
    RAISE EXCEPTION 'Verified owner could not claim institution';
  END IF;
  IF EXISTS(SELECT 1 FROM user_roles WHERE user_id = '00000000-0000-4000-8000-000000000004') THEN
    RAISE EXCEPTION 'Institution owner was promoted to platform admin';
  END IF;
END $$;
ROLLBACK;
\echo Institutional isolation assertions passed.
