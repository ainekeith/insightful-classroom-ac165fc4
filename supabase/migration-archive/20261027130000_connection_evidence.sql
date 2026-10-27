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
