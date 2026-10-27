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
