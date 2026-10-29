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