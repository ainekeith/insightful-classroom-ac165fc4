const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const EMOTIONS = ["engagement", "confusion", "boredom", "frustration"] as const;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { image } = await req.json().catch(() => ({}));

    if (typeof image !== "string" || !image.startsWith("data:image/")) {
      return json({ error: "A base64 data-URL 'image' is required", code: "bad_image" }, 400);
    }

    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) {
      return json({ error: "AI is not configured", code: "missing_api_key" }, 401);
    }

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "system",
            content:
              "You are a classroom engagement analyst. Look at the learner's face and classify their " +
              "learning state into EXACTLY one of: engagement, confusion, boredom, frustration. " +
              "engagement = attentive, alert, focused on the lesson. confusion = puzzled, furrowed brow, " +
              "uncertain. boredom = disinterested, drowsy, looking away, yawning. frustration = tense, " +
              "irritated, distressed. Always call the tool.",
          },
          {
            role: "user",
            content: [
              { type: "text", text: "Classify this learner's state." },
              { type: "image_url", image_url: { url: image } },
            ],
          },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "report_emotion",
              description: "Report the learner's classroom emotional state",
              parameters: {
                type: "object",
                properties: {
                  emotion: { type: "string", enum: EMOTIONS },
                  confidence: { type: "number", description: "0 to 1 confidence" },
                  face_present: { type: "boolean", description: "Whether a human face is visible" },
                },
                required: ["emotion", "confidence", "face_present"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "report_emotion" } },
      }),
    });

    if (response.status === 429) {
      return json({ error: "AI rate limit reached, try again shortly", code: "rate_limited" }, 429);
    }
    if (response.status === 402) {
      return json({ error: "AI credits exhausted. Add credits to continue.", code: "no_credits" }, 402);
    }
    if (!response.ok) {
      const details = await response.text();
      return json({ error: "Emotion analysis failed", code: "gateway_error", details }, 502);
    }

    const data = await response.json();
    const call = data?.choices?.[0]?.message?.tool_calls?.[0];
    if (!call) return json({ error: "No analysis returned", code: "empty_result" }, 502);

    const args = JSON.parse(call.function.arguments ?? "{}");
    const emotion = EMOTIONS.includes(args.emotion) ? args.emotion : "engagement";
    const confidence = Math.min(1, Math.max(0, Number(args.confidence) || 0.5));

    return json({
      emotion,
      confidence,
      face_present: args.face_present !== false,
      model: "google/gemini-2.5-flash",
    });
  } catch (err) {
    return json({ error: "Something went wrong analyzing emotion", details: String(err) }, 500);
  }
});
