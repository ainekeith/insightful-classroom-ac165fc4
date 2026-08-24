import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const inviteCode = typeof body.invite_code === "string" ? body.invite_code.trim() : "";
    const displayName =
      typeof body.display_name === "string" ? body.display_name.trim().slice(0, 60) : "";
    const studentCode =
      typeof body.student_code === "string" ? body.student_code.trim().slice(0, 40) : "";

    if (!inviteCode || displayName.length < 2) {
      return json({ error: "invite_code and display_name are required" }, 400);
    }

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: invite } = await admin
      .from("session_invites")
      .select("id, session_id, expires_at")
      .eq("invite_code", inviteCode)
      .maybeSingle();

    if (!invite) return json({ error: "Invalid invite link" }, 404);
    if (new Date(invite.expires_at) < new Date()) {
      return json({ error: "This invite link has expired" }, 410);
    }

    const { data: session } = await admin
      .from("sessions")
      .select("id, session_name, status")
      .eq("id", invite.session_id)
      .maybeSingle();

    if (!session) return json({ error: "Session not found" }, 404);

    // Get or create the live room for this session
    let { data: room } = await admin
      .from("live_rooms")
      .select("*")
      .eq("session_id", session.id)
      .maybeSingle();

    if (!room) {
      const { data: newRoom, error: createError } = await admin
        .from("live_rooms")
        .insert({
          session_id: session.id,
          room_name: `scased-${session.id.slice(0, 8)}-${Date.now()}`,
          status: "live",
        })
        .select()
        .single();
      if (createError) return json({ error: "Failed to create room" }, 500);
      room = newRoom;
    }

    // Try to match a known student and mark attendance
    let matchedStudent: { id: string; first_name: string; last_name: string } | null = null;
    if (studentCode) {
      const { data } = await admin
        .from("students")
        .select("id, first_name, last_name")
        .eq("student_code", studentCode)
        .maybeSingle();
      matchedStudent = data ?? null;
    }
    if (!matchedStudent) {
      const parts = displayName.split(/\s+/);
      if (parts.length >= 2) {
        const { data } = await admin
          .from("students")
          .select("id, first_name, last_name")
          .ilike("first_name", parts[0])
          .ilike("last_name", parts[parts.length - 1])
          .maybeSingle();
        matchedStudent = data ?? null;
      }
    }

    if (matchedStudent) {
      const { data: existing } = await admin
        .from("attendance")
        .select("id")
        .eq("session_id", session.id)
        .eq("student_id", matchedStudent.id)
        .maybeSingle();
      if (!existing) {
        await admin.from("attendance").insert({
          session_id: session.id,
          student_id: matchedStudent.id,
          confidence_score: 1.0,
        });
      }
    }

    // Build a LiveKit access token (student permissions)
    const apiKey = Deno.env.get("LIVEKIT_API_KEY")!;
    const apiSecret = Deno.env.get("LIVEKIT_API_SECRET")!;
    const identity = `${displayName}${studentCode ? ` (${studentCode})` : ""}`;

    const now = Math.floor(Date.now() / 1000);
    const payload = {
      iss: apiKey,
      sub: identity,
      nbf: now,
      exp: now + 7200,
      jti: crypto.randomUUID(),
      video: {
        roomJoin: true,
        room: room.room_name,
        canPublish: true,
        canSubscribe: true,
        canPublishData: true,
      },
      metadata: JSON.stringify({
        role: "student",
        guest: true,
        studentId: matchedStudent?.id ?? null,
        displayName,
      }),
    };

    const encode = (obj: unknown) =>
      btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(obj))))
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");

    const signingInput = `${encode({ alg: "HS256", typ: "JWT" })}.${encode(payload)}`;
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(apiSecret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const signature = await crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(signingInput),
    );
    const encodedSignature = btoa(String.fromCharCode(...new Uint8Array(signature)))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");

    return json({
      token: `${signingInput}.${encodedSignature}`,
      room_name: room.room_name,
      room_id: room.id,
      role: "student",
      livekit_url: Deno.env.get("LIVEKIT_URL"),
      session_id: session.id,
      session_name: session.session_name,
      matched_student: matchedStudent
        ? `${matchedStudent.first_name} ${matchedStudent.last_name}`
        : null,
    });
  } catch (err) {
    return json({ error: "Internal server error", details: String(err) }, 500);
  }
});
