import { RoomServiceClient } from 'https://esm.sh/livekit-server-sdk@2.15.0';
import { authorizeSession, authFailure, corsHeaders, json } from '../_shared/sessionAuth.ts';
import { resolveProvider } from '../_shared/aiProvider.ts';

// Authenticated and session-scoped; never returns credentials or other room names.
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'POST required' }, 405);
  try {
    const { session_id } = await req.json();
    if (typeof session_id !== 'string') return json({ error: 'Session required' }, 400);
    const { admin, userId } = await authorizeSession(req, session_id);
    const { data: permitted, error: budgetError } = await admin.rpc('consume_analysis_budget', {
      rate_scope: `diagnostics:${userId}:${session_id}`, max_requests: 3, window_seconds: 60,
    });
    if (budgetError) throw budgetError;
    if (!permitted) return json({ error: 'Please wait a minute before checking again' }, 429);
    const url = Deno.env.get('LIVEKIT_URL');
    const key = Deno.env.get('LIVEKIT_API_KEY');
    const secret = Deno.env.get('LIVEKIT_API_SECRET');
    const videoConfigured = !!(url && key && secret);
    let videoReachable = false;
    let roomExists = false;
    if (url && key && secret) {
      try {
        const rooms = await new RoomServiceClient(url.replace(/^ws/, 'http'), key, secret, { requestTimeout: 5 })
          .listRooms([`scased-${session_id}`]);
        videoReachable = true;
        roomExists = rooms.length > 0;
      } catch { /* Do not expose provider responses, URLs or authentication details. */ }
    }
    const { data: events, error } = await admin.from('live_connection_events').select('occurred_at')
      .eq('session_id', session_id).order('occurred_at', { ascending: false }).limit(1);
    if (error) throw error;
    return json({ videoConfigured, videoReachable, roomExists, webhookSeen: !!events?.length,
      latestConnectionAt: events?.[0]?.occurred_at ?? null,
      expressionConfigured: !!resolveProvider(name=>Deno.env.get(name)),
    });
  } catch (error) { return authFailure(error); }
});
