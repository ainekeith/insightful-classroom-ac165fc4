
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
