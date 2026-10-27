
-- Add unique constraint for upsert in livekit-token edge function
ALTER TABLE public.live_participants ADD CONSTRAINT live_participants_room_user_unique UNIQUE (room_id, user_id);
