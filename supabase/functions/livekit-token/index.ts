import { AccessToken, RoomServiceClient } from 'https://esm.sh/livekit-server-sdk@2.15.0';
import { authorizeSession, authFailure, corsHeaders, json } from '../_shared/sessionAuth.ts';

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'POST required' }, 405);
  try {
    const { session_id } = await req.json();
    if (typeof session_id !== 'string') return json({ error: 'session_id is required' }, 400);
    const { admin, session, userId, identity, role, studentId } = await authorizeSession(req, session_id);
    if (session.status !== 'active') return json({ error: 'This class is not active' }, 409);
    const apiKey = Deno.env.get('LIVEKIT_API_KEY');
    const apiSecret = Deno.env.get('LIVEKIT_API_SECRET');
    const url = Deno.env.get('LIVEKIT_URL');
    if (!apiKey || !apiSecret || !url) return json({ error: 'Live video is not configured' }, 503);
    const { error: roomError } = await admin.from('live_rooms').upsert({
      session_id, room_name: `scased-${session_id}`, status: 'live',
    }, { onConflict: 'session_id', ignoreDuplicates: true });
    if (roomError) throw roomError;
    const { data: room, error } = await admin.from('live_rooms').select('*').eq('session_id', session_id).single();
    if (error) throw error;
    if (room.status === 'ended') return json({ error: 'This meeting has ended' }, 409);
    await new RoomServiceClient(url.replace(/^ws/, 'http'), apiKey, apiSecret).createRoom({ name: room.room_name });
    const { error: participantError } = await admin.from('live_participants').upsert({
      room_id: room.id, user_id: userId, role, joined_at: new Date().toISOString(), left_at: null,
    }, { onConflict: 'room_id,user_id' });
    if (participantError) throw participantError;
    const { data: profile } = await admin.from('profiles').select('display_name').eq('user_id', userId).maybeSingle();
    const token = new AccessToken(apiKey, apiSecret, {
      identity, name: profile?.display_name || 'Participant', ttl: '2h',
      metadata: JSON.stringify({ userId, role, studentId, sessionId: session_id }),
    });
    token.addGrant({ roomJoin: true, room: room.room_name, canPublish: true, canSubscribe: true, canPublishData: true });
    return json({ token: await token.toJwt(), room_name: room.room_name, room_id: room.id,
      role, student_id: studentId, livekit_url: url });
  } catch (error) { return authFailure(error); }
});
