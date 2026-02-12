import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Validate auth
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } =
      await supabase.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userId = claimsData.claims.sub as string;

    const { session_id } = await req.json();
    if (!session_id) {
      return new Response(
        JSON.stringify({ error: "session_id is required" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Use service role client for admin queries
    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Get or create live room
    let { data: room } = await adminClient
      .from("live_rooms")
      .select("*")
      .eq("session_id", session_id)
      .maybeSingle();

    if (!room) {
      const roomName = `scased-${session_id.slice(0, 8)}-${Date.now()}`;
      const { data: newRoom, error: createError } = await adminClient
        .from("live_rooms")
        .insert({
          session_id,
          room_name: roomName,
          status: "live",
        })
        .select()
        .single();

      if (createError) {
        return new Response(
          JSON.stringify({ error: "Failed to create room", details: createError.message }),
          {
            status: 500,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
      room = newRoom;
    }

    // Check user roles to determine host/student
    const { data: userRoles } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);

    const isInstructor =
      userRoles?.some(
        (r: { role: string }) =>
          r.role === "instructor" || r.role === "admin"
      ) ?? false;
    const participantRole = isInstructor ? "host" : "student";

    // Insert participant record
    await adminClient.from("live_participants").upsert(
      {
        room_id: room.id,
        user_id: userId,
        role: participantRole,
        joined_at: new Date().toISOString(),
        left_at: null,
      },
      { onConflict: "room_id,user_id", ignoreDuplicates: false }
    );

    // Get user profile for identity
    const { data: profile } = await adminClient
      .from("profiles")
      .select("display_name")
      .eq("user_id", userId)
      .maybeSingle();

    const identity = profile?.display_name || userId;

    // Generate LiveKit token manually using JWT
    const apiKey = Deno.env.get("LIVEKIT_API_KEY")!;
    const apiSecret = Deno.env.get("LIVEKIT_API_SECRET")!;

    // Create JWT for LiveKit
    const header = { alg: "HS256", typ: "JWT" };
    const now = Math.floor(Date.now() / 1000);
    const payload = {
      iss: apiKey,
      sub: identity,
      nbf: now,
      exp: now + 7200, // 2 hours
      jti: crypto.randomUUID(),
      video: {
        roomJoin: true,
        room: room.room_name,
        canPublish: true,
        canSubscribe: true,
        canPublishData: true,
      },
      metadata: JSON.stringify({
        userId,
        role: participantRole,
      }),
    };

    // Base64url encode
    const encode = (obj: unknown) => {
      const str = JSON.stringify(obj);
      const bytes = new TextEncoder().encode(str);
      return btoa(String.fromCharCode(...bytes))
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");
    };

    const encodedHeader = encode(header);
    const encodedPayload = encode(payload);
    const signingInput = `${encodedHeader}.${encodedPayload}`;

    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(apiSecret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );

    const signature = await crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(signingInput)
    );

    const encodedSignature = btoa(
      String.fromCharCode(...new Uint8Array(signature))
    )
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");

    const livekitToken = `${signingInput}.${encodedSignature}`;

    return new Response(
      JSON.stringify({
        token: livekitToken,
        room_name: room.room_name,
        room_id: room.id,
        role: participantRole,
        livekit_url: Deno.env.get("LIVEKIT_URL"),
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: "Internal server error", details: String(err) }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
