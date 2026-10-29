import { RoomServiceClient } from 'https://esm.sh/livekit-server-sdk@2.15.0';
import { adminClient, authorizeSession, authFailure, corsHeaders, json } from '../_shared/sessionAuth.ts';

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'POST required' }, 405);
  try {
    const { room_id } = await req.json();
    if (typeof room_id !== 'string') return json({ error: 'Room required' }, 400);
    const { data: room } = await adminClient().from('live_rooms').select('session_id, room_name').eq('id', room_id).maybeSingle();
    if (!room) return json({ error: 'Room unavailable' }, 404);
    const { admin, role } = await authorizeSession(req, room.session_id);
    if (role !== 'host') return json({ error: 'Only session hosts can end the class' }, 403);
    const url = Deno.env.get('LIVEKIT_URL');
    const key = Deno.env.get('LIVEKIT_API_KEY');
    const secret = Deno.env.get('LIVEKIT_API_SECRET');
    if (!url || !key || !secret) return json({ error: 'Live video is not configured' }, 503);
    // Close access transactionally before disconnecting participants. Retrying is safe.
    const { error } = await admin.rpc('close_class', { target: room.session_id });
    if (error) throw error;
    const service = new RoomServiceClient(url.replace(/^ws/, 'http'), key, secret);
    // An absent LiveKit room is already ended; listRooms avoids treating that as failure.
    const rooms = await service.listRooms([room.room_name]);
    if (rooms.length) await service.deleteRoom(room.room_name);
    return json({ success: true });
  } catch (error) { return authFailure(error); }
});
