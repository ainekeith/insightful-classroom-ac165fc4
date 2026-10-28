import { adminClient, corsHeaders, json } from '../_shared/sessionAuth.ts';
import { resolveProvider } from '../_shared/aiProvider.ts';

// Public release diagnostics expose capability flags only, never keys, rows or counts.
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'GET') return json({ error: 'GET required' }, 405);
  let databaseReady = false;
  try {
    const { error } = await adminClient().from('institutions').select('id').limit(1);
    databaseReady = !error;
  } catch { /* Report readiness without leaking internal errors. */ }
  return json({
    release: '2026-10-institutional-foundation',
    databaseReady,
    livekitConfigured: ['LIVEKIT_URL', 'LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET'].every(key => !!Deno.env.get(key)),
    emotionConfigured: !!resolveProvider(name=>Deno.env.get(name)),
    emotionProvider: resolveProvider(name=>Deno.env.get(name))?.kind??null,
  });
});
