export interface GuestSessionData {
  token: string;
  room_name: string;
  room_id: string;
  role: 'student';
  livekit_url: string;
  session_id: string;
  session_name: string;
  matched_student: string | null;
  attendance_status: 'marked' | 'pending_review';
}

const KEY = 'scased_guest_session';

export function storeGuestSession(data: GuestSessionData) {
  sessionStorage.setItem(KEY, JSON.stringify(data));
}

export function getGuestSession(sessionId?: string): GuestSessionData | null {
  const raw = sessionStorage.getItem(KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as GuestSessionData;
    if (
      !parsed.token ||
      !parsed.livekit_url ||
      !parsed.room_id ||
      !parsed.session_id ||
      (sessionId && parsed.session_id !== sessionId)
    ) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearGuestSession() {
  sessionStorage.removeItem(KEY);
}
