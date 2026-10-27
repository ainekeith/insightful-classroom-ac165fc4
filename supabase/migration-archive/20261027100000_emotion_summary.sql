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
