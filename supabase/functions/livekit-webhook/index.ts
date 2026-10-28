import { WebhookReceiver, RoomServiceClient } from 'https://esm.sh/livekit-server-sdk@2.15.0';
import { adminClient, json } from '../_shared/sessionAuth.ts';

Deno.serve(async req => {
  if (req.method !== 'POST') return json({ error: 'POST required' }, 405);
  const key = Deno.env.get('LIVEKIT_API_KEY');
  const secret = Deno.env.get('LIVEKIT_API_SECRET');
  const url = Deno.env.get('LIVEKIT_URL');
  if (!key || !secret || !url) return json({ error: 'Media service unavailable' }, 503);
  const raw = await req.text();
  if (raw.length > 100_000) return json({ error: 'Payload too large' }, 413);
  let event;
  try {
    event = await new WebhookReceiver(key, secret).receive(raw, req.headers.get('Authorization') ?? undefined);
  } catch { return json({ error: 'Invalid webhook signature' }, 401); }
  if (!['participant_joined', 'participant_left', 'room_finished'].includes(event.event)) return json({ accepted: true });
  if (!event.id || !event.room?.name || !event.room.sid) return json({ error: 'Incomplete event' }, 400);
  try {
    const admin = adminClient();
    const { data: room, error: roomError } = await admin.from('live_rooms').select('session_id, status').eq('room_name', event.room.name).maybeSingle();
    if (roomError) throw roomError;
    if (!room) return json({ accepted: true });
    const { data: session, error: sessionError } = await admin.from('sessions').select('status,institution_id,created_by,course_id').eq('id', room.session_id).single();
    if (sessionError) throw sessionError;
    // Reject a previously issued token which attempts to recreate/rejoin an ended class.
    // Disable LiveKit room auto-creation as well for prevention before admission.
    let unauthorized = room.status === 'ended' || session.status !== 'active';
    if(event.event==='participant_joined' && !unauthorized){
      const identity=event.participant?.identity??'';
      if(identity.startsWith('guest-')){
        let metadata: {inviteId?:string;sessionId?:string}={};
        try{metadata=JSON.parse(event.participant?.metadata??'{}');}catch{/* Invalid guest binding is denied. */}
        const {data:invite,error:inviteError}=await admin.from('session_invites').select('id,expires_at,revoked_at').eq('id',metadata.inviteId??'00000000-0000-0000-0000-000000000000').eq('session_id',room.session_id).maybeSingle();
        if(inviteError)throw inviteError;
        unauthorized=metadata.sessionId!==room.session_id||!invite||!!invite.revoked_at||new Date(invite.expires_at).getTime()<=Date.now();
      }else{
        const {data:member,error:memberError}=await admin.from('institution_memberships').select('role').eq('institution_id',session.institution_id).eq('user_id',identity).maybeSingle();
        const {data:assignment,error:assignmentError}=await admin.from('session_members').select('role').eq('session_id',room.session_id).eq('user_id',identity).maybeSingle();
        if(memberError||assignmentError)throw memberError??assignmentError;
        let assignedInstructor=false;
        if(member?.role==='instructor'&&session.course_id){
          const {data:enrollment,error:enrollmentError}=await admin.from('course_enrollments').select('role').eq('course_id',session.course_id).eq('user_id',identity).maybeSingle();
          if(enrollmentError)throw enrollmentError;
          assignedInstructor=enrollment?.role==='instructor';
        }
        unauthorized=!member||!(member.role==='admin'||assignedInstructor||
          (!session.course_id&&member.role==='instructor'&&(session.created_by===identity||assignment?.role==='host'))||
          (assignment?.role==='student'&&member.role==='student'));
      }
    }
    if (event.event === 'participant_joined' && unauthorized) {
      await new RoomServiceClient(url.replace(/^ws/, 'http'), key, secret)
        .removeParticipant(event.room.name, event.participant?.identity ?? '');
    }
    const occurredAt = new Date(Number(event.createdAt) * 1000);
    if (!Number.isFinite(occurredAt.getTime())) return json({ error: 'Invalid event time' }, 400);
    const { error } = await admin.from('live_connection_events').upsert({
      event_id: event.id, session_id: room.session_id, room_sid: event.room.sid,
      participant_identity: event.participant?.identity ?? null, participant_sid: event.participant?.sid ?? null,
      event_kind: event.event, occurred_at: occurredAt.toISOString(),
    }, { onConflict: 'event_id', ignoreDuplicates: true });
    if (error) throw error;
    return json({ accepted: true });
  } catch {
    // Non-2xx lets LiveKit retry. Evidence is idempotent across retries.
    return json({ error: 'Could not process media event' }, 503);
  }
});
