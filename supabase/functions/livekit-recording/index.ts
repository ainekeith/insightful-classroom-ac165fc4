import { corsHeaders, json } from '../_shared/sessionAuth.ts';

// Recording requires actual LiveKit egress, private object storage and lifecycle
// handling. Never acknowledge a recording which has not been started.
Deno.serve(req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  return json({ error: 'Recording is not configured yet. Ending a class uses end-class.' }, 501);
});
