import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.89.0';
import { jwtVerify } from 'https://esm.sh/jose@5.9.6';

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};
export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}
export function adminClient() {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
}
export async function authorizeSession(req: Request, sessionId: string, allowGuest = false) {
  const authorization = req.headers.get('Authorization') ?? '';
  const token = authorization.replace(/^Bearer /, '');
  if (!token || !authorization.startsWith('Bearer ')) throw new Error('unauthorized');
  const admin = adminClient();
  const { data: session, error } = await admin.from('sessions')
    .select('id, status, institution_id').eq('id', sessionId).maybeSingle();
  if (error || !session?.institution_id) throw new Error('forbidden');
  if (allowGuest && Deno.env.get('LIVEKIT_API_SECRET')) {
    try {
      const { payload } = await jwtVerify(token, new TextEncoder().encode(Deno.env.get('LIVEKIT_API_SECRET')!), {
        algorithms: ['HS256'], issuer: Deno.env.get('LIVEKIT_API_KEY'),
      });
      const metadata = JSON.parse(String(payload.metadata ?? '{}'));
      const { data: room } = await admin.from('live_rooms').select('room_name, status')
        .eq('session_id', sessionId).maybeSingle();
      const video = payload.video as { room?: string; roomJoin?: boolean } | undefined;
      const { data: invite } = await admin.from('session_invites').select('revoked_at, expires_at')
        .eq('id', metadata.inviteId ?? '').eq('session_id', sessionId).maybeSingle();
      if (metadata.guest === true && metadata.sessionId === sessionId && room?.status === 'live'
          && invite && !invite.revoked_at && new Date(invite.expires_at).getTime() > Date.now()
          && video?.room === room.room_name && video?.roomJoin && payload.sub) {
        return { admin, session, identity: payload.sub, studentId: null as string | null, role: 'student', userId: null as string | null };
      }
    } catch { /* Try institutional authentication below. */ }
  }
  const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authorization } },
  });
  const { data: { user }, error: authError } = await client.auth.getUser(token);
  if (authError || !user) throw new Error('unauthorized');
  const { data: allowed, error: accessError } = await client.rpc('can_access_session', { target: sessionId });
  if (accessError || !allowed) throw new Error('forbidden');
  const { data: member } = await admin.from('session_members').select('role, student_id')
    .eq('session_id', sessionId).eq('user_id', user.id).maybeSingle();
  return { admin, session, identity: user.id, studentId: member?.student_id ?? null,
    role: member?.role ?? 'host', userId: user.id };
}
export function authFailure(error: unknown) {
  const message = error instanceof Error ? error.message : '';
  if (message === 'unauthorized') return json({ error: 'Authentication required' }, 401);
  if (message === 'forbidden') return json({ error: 'You do not have access to this session' }, 403);
  console.error('Session operation failed', message);
  return json({ error: 'Session service unavailable' }, 500);
}
