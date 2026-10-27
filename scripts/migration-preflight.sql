-- Read-only checks for the existing source schema. Run with trusted operator access.
BEGIN TRANSACTION READ ONLY;
SELECT 'students' AS relation, count(*) AS rows FROM public.students
UNION ALL SELECT 'sessions', count(*) FROM public.sessions
UNION ALL SELECT 'attendance', count(*) FROM public.attendance
UNION ALL SELECT 'emotion_logs', count(*) FROM public.emotion_logs
UNION ALL SELECT 'live_rooms', count(*) FROM public.live_rooms
UNION ALL SELECT 'auth.users', count(*) FROM auth.users;
SELECT session_id, count(*) AS conflicting_rooms FROM public.live_rooms
  GROUP BY session_id HAVING count(*) > 1;
SELECT schemaname, tablename, policyname, roles, cmd, qual, with_check
  FROM pg_policies WHERE schemaname IN ('public', 'storage') ORDER BY schemaname, tablename;
SELECT id, public FROM storage.buckets;
SELECT version FROM supabase_migrations.schema_migrations ORDER BY version;
COMMIT;
