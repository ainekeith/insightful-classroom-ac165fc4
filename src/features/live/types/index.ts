export interface LiveRoom {
  id: string;
  session_id: string;
  room_name: string;
  status: 'scheduled' | 'live' | 'ended';
  recording_url: string | null;
  created_at: string;
}

export interface LiveParticipant {
  id: string;
  room_id: string;
  user_id: string;
  role: 'host' | 'student';
  joined_at: string;
  left_at: string | null;
}

export interface ChatMessage {
  id: string;
  room_id: string;
  sender_id: string;
  message: string;
  created_at: string;
  sender_name?: string;
}

export interface LiveRoomToken {
  token: string;
  room_name: string;
  role: 'host' | 'student';
}
