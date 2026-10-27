import { authorizeSession, authFailure, corsHeaders, json } from '../_shared/sessionAuth.ts';

const emotions = ['engagement', 'confusion', 'boredom', 'frustration'];

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'POST required' }, 405);
  try {
    if (Number(req.headers.get('content-length')) > 400_000) return json({ error: 'Image too large' }, 413);
    const bodyText = await req.text();
    if (bodyText.length > 400_000) return json({ error: 'Image too large' }, 413);
    const { image, session_id, request_id, persist = false, consent = false } = JSON.parse(bodyText);
    if (typeof session_id !== 'string' || typeof image !== 'string' ||
        !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(image)) return json({ error: 'Session and JPEG image required' }, 400);
    const { admin, session, identity, studentId, role } = await authorizeSession(req, session_id, true);
    if (session.status !== 'active') return json({ error: 'Class is not active' }, 409);
    if (persist && (!consent || role !== 'student')) return json({ error: 'Learner consent required' }, 403);
    if (persist && (typeof request_id !== 'string' || !/^[0-9a-f-]{36}$/i.test(request_id))) return json({ error: 'Request ID required' }, 400);
    const { data: permitted, error: rateError } = await admin.rpc('consume_analysis_budget', {
      rate_scope: `emotion:${session_id}:${identity}`, max_requests: role === 'host' ? 120 : 6, window_seconds: 60,
    });
    if (rateError) throw rateError;
    if (!permitted) return json({ error: 'Analysis limit reached; try again later', code: 'rate_limited' }, 429);
    const { data: tenantBudget, error: tenantError } = await admin.rpc('consume_analysis_budget', {
      rate_scope: `institution:${session.institution_id}`, max_requests: 600, window_seconds: 60,
    });
    if (tenantError) throw tenantError;
    if (!tenantBudget) return json({ error: 'Institution analysis limit reached', code: 'rate_limited' }, 429);
    const apiKey = Deno.env.get('EMOTION_API_KEY');
    const endpoint = Deno.env.get('EMOTION_API_URL');
    const model = Deno.env.get('EMOTION_MODEL');
    if (!apiKey || !endpoint || !model) return json({ error: 'Analysis provider is not configured' }, 503);
    const response = await fetch(endpoint, {
      method: 'POST', signal: AbortSignal.timeout(20_000),
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages: [
        { role: 'system', content: 'Estimate visible learning-related expression only. Do not claim to know internal emotion or understanding. Classify engagement, confusion, boredom, frustration, or uncertain. Use uncertain for ambiguous, poor-quality, multiple-face or unusable images. Always call report_emotion.' },
        { role: 'user', content: [{ type: 'text', text: 'Estimate the visible expression.' }, { type: 'image_url', image_url: { url: image } }] },
      ], tools: [{ type: 'function', function: { name: 'report_emotion', parameters: {
        type: 'object', properties: { emotion: { type: 'string', enum: [...emotions, 'uncertain'] },
          confidence: { type: 'number', minimum: 0, maximum: 1 }, face_present: { type: 'boolean' } },
        required: ['emotion', 'confidence', 'face_present'], additionalProperties: false,
      } } }], tool_choice: { type: 'function', function: { name: 'report_emotion' } } }),
    });
    if (!response.ok) return json({ error: 'Analysis provider unavailable', code: response.status === 429 ? 'rate_limited' : 'provider_error' }, response.status === 429 ? 429 : 502);
    const data = await response.json();
    const call = data?.choices?.[0]?.message?.tool_calls?.[0];
    if (call?.function?.name !== 'report_emotion') return json({ error: 'Invalid analysis response' }, 502);
    const result = JSON.parse(call.function.arguments);
    if (!emotions.includes(result.emotion) || typeof result.confidence !== 'number' ||
        !Number.isFinite(result.confidence) || result.confidence < 0.65 || result.confidence > 1 || result.face_present !== true) {
      return json({ emotion: null, confidence: null, face_present: result.face_present === true, status: 'uncertain', model });
    }
    if (persist) {
      const { error } = await admin.from('emotion_logs').upsert({ session_id, student_id: studentId,
        participant_identity: identity, emotion: result.emotion, confidence: result.confidence,
        model_version: model, request_id,
      }, { onConflict: 'request_id', ignoreDuplicates: true });
      if (error) throw error;
    }
    return json({ ...result, model, status: 'classified' });
  } catch (error) { return authFailure(error); }
});
