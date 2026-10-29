import { AccessToken, RoomServiceClient } from 'https://esm.sh/livekit-server-sdk@2.15.0';
import { adminClient, corsHeaders, json } from '../_shared/sessionAuth.ts';

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'POST required' }, 405);
  try {
    const raw = await req.text();
    if (raw.length > 4096) return json({ error: 'Request too large' }, 413);
    const body = JSON.parse(raw);
    const code = typeof body.invite_code === 'string' ? body.invite_code.trim() : '';
    if (!/^[0-9a-f]{32}$/i.test(code)) return json({ error: 'Invalid invite code', code: 'bad_invite' }, 400);
    const admin = adminClient();
    const { data: invite, error } = await admin.from('session_invites')
      .select('id, session_id, expires_at, revoked_at').eq('invite_code', code).maybeSingle();
    if (error) throw error;
    if (!invite || invite.revoked_at || new Date(invite.expires_at).getTime() <= Date.now()) {
      return json({ error: 'This invite is invalid, expired or revoked', code: 'invite_unavailable' }, 410);
    }
    // Invalid random codes must not create persistent rate-limit rows.
    const { data: permitted, error: budgetError } = await admin.rpc('consume_analysis_budget', {
      rate_scope: `invite:${code}`, max_requests: 120, window_seconds: 60,
    });
    if (budgetError) throw budgetError;
    if (!permitted) return json({ error: 'Too many join requests; try again shortly' }, 429);
    const { data: session } = await admin.from('sessions')
      .select('id, institution_id, session_name, course_name, instructor_name, status').eq('id', invite.session_id).maybeSingle();
    if (!session?.institution_id || session.status === 'completed') return json({ error: 'This class is unavailable', code: 'session_unavailable' }, 409);
    const url = Deno.env.get('LIVEKIT_URL');
    const apiKey = Deno.env.get('LIVEKIT_API_KEY');
    const apiSecret = Deno.env.get('LIVEKIT_API_SECRET');
    if (body.action === 'validate') return json({
      valid: true, session_id: session.id, session_name: session.session_name, course_name: session.course_name,
      instructor_name: session.instructor_name, session_status: session.status,
      livekit_configured: !!(url && apiKey && apiSecret), expires_at: invite.expires_at,
    });
    if (session.status !== 'active') return json({ error: 'Wait for your instructor to start this class', code: 'session_not_active' }, 409);
    const name = typeof body.display_name === 'string' ? body.display_name.trim().slice(0, 60) : '';
    if (name.length < 2) return json({ error: 'Please enter your full name' }, 400);
    if (!url || !apiKey || !apiSecret) return json({ error: 'Live video is not configured' }, 503);
    const { error: createError } = await admin.from('live_rooms').upsert({
      session_id: session.id, room_name: `scased-${session.id}`, status: 'live',
    }, { onConflict: 'session_id', ignoreDuplicates: true });
    if (createError) throw createError;
    const { data: room, error: roomError } = await admin.from('live_rooms').select('*').eq('session_id', session.id).single();
    if (roomError) throw roomError;
    if (room.status === 'ended') return json({ error: 'This meeting has ended' }, 409);
    await new RoomServiceClient(url.replace(/^ws/, 'http'), apiKey, apiSecret).createRoom({ name: room.room_name });
    const studentCode = typeof body.student_code === 'string' ? body.student_code.trim().slice(0, 40) : null;
    const { data: existing, error: pendingError } = await admin.from('pending_attendance').select('id')
      .eq('session_id', session.id).eq('display_name', name).eq('status', 'pending').limit(1);
    if (pendingError) throw pendingError;
    if (!existing?.length) {
      const { error: queueError } = await admin.from('pending_attendance').insert({
        session_id: session.id, display_name: name, student_code: studentCode || null, source: 'guest_join',
      });
      if (queueError) throw queueError;
    }
    const token = new AccessToken(apiKey, apiSecret, {
      identity: `guest-${crypto.randomUUID()}`, name, ttl: '2h',
      metadata: JSON.stringify({ role: 'student', guest: true, studentId: null,
        sessionId: session.id, inviteId: invite.id, displayName: name }),
    });
    token.addGrant({ roomJoin: true, room: room.room_name, canPublish: true, canSubscribe: true, canPublishData: true });
    return json({ token: await token.toJwt(), room_name: room.room_name, room_id: room.id, role: 'student',
      livekit_url: url, session_id: session.id, session_name: session.session_name,
      matched_student: null, attendance_status: 'pending_review' });
  } catch (error) {
    console.error('Guest join failed', error instanceof Error ? error.message : 'unknown');
    return json({ error: 'Could not join the classroom', code: 'join_failed' }, 500);
  }
});
