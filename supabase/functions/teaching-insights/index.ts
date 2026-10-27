import { authorizeSession, authFailure, corsHeaders, json } from '../_shared/sessionAuth.ts';

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'POST required' }, 405);
  try {
    const { session_id } = await req.json();
    if (typeof session_id !== 'string') return json({ error: 'Session required' }, 400);
    const { admin, role } = await authorizeSession(req, session_id);
    if (role !== 'host') return json({ error: 'Instructor access required' }, 403);
    const { data: permitted, error: budgetError } = await admin.rpc('consume_analysis_budget', {
      rate_scope: `insights:${session_id}`, max_requests: 3, window_seconds: 60,
    });
    if (budgetError) throw budgetError;
    if (!permitted) return json({ error: 'Please wait before requesting more insights' }, 429);
    const apiKey = Deno.env.get('EMOTION_API_KEY');
    const endpoint = Deno.env.get('EMOTION_API_URL');
    const model = Deno.env.get('EMOTION_MODEL');
    if (!apiKey || !endpoint || !model) return json({ error: 'Analysis provider is not configured' }, 503);
    const { data: observations, error } = await admin.from('emotion_logs').select('emotion, confidence')
      .eq('session_id', session_id).order('timestamp', { ascending: false }).limit(500);
    if (error) throw error;
    if (!observations?.length) return json({ insights: [] });
    const breakdown = observations.reduce((counts: Record<string, number>, row) => {
      counts[row.emotion] = (counts[row.emotion] || 0) + 1; return counts;
    }, {});
    const response = await fetch(endpoint, {
      method: 'POST', signal: AbortSignal.timeout(20_000),
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages: [
        { role: 'system', content: 'Suggest at most 3 optional teaching actions from uncertain visual expression estimates. These are sampled observations, not proof of emotion, comprehension or class-wide coverage. State that limitation. Do not invent trends from aggregate counts or recommend grading/punishment. Always call provide_insights.' },
        { role: 'user', content: JSON.stringify({ window: 'Up to 500 most recent observations', count: observations.length, breakdown }) },
      ], tools: [{ type: 'function', function: { name: 'provide_insights', parameters: {
        type: 'object', properties: { insights: { type: 'array', maxItems: 3, items: {
          type: 'object', properties: { title: { type: 'string' }, description: { type: 'string' },
            priority: { type: 'string', enum: ['high', 'medium', 'low'] }, type: { type: 'string', enum: ['warning', 'suggestion', 'positive'] } },
          required: ['title', 'description', 'priority', 'type'], additionalProperties: false,
        } } }, required: ['insights'], additionalProperties: false,
      } } }], tool_choice: { type: 'function', function: { name: 'provide_insights' } } }),
    });
    if (!response.ok) return json({ error: 'Teaching suggestions are temporarily unavailable' }, 502);
    const data = await response.json();
    const call = data?.choices?.[0]?.message?.tool_calls?.[0];
    if (call?.function?.name !== 'provide_insights') return json({ error: 'Invalid provider response' }, 502);
    const parsed = JSON.parse(call.function.arguments);
    const insights = Array.isArray(parsed.insights) ? parsed.insights.filter((item: Record<string, unknown>) =>
      typeof item.title === 'string' && typeof item.description === 'string' &&
      ['high', 'medium', 'low'].includes(String(item.priority)) && ['warning', 'suggestion', 'positive'].includes(String(item.type))
    ).slice(0, 3) : [];
    return json({ insights });
  } catch (error) { return authFailure(error); }
});
