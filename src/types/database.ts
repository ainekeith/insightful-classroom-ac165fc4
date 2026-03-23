export type Emotion = 'engagement' | 'confusion' | 'boredom' | 'frustration';
export type SessionStatus = 'pending' | 'active' | 'completed';

export interface Student {
  id: string;
  student_code: string;
  first_name: string;
  last_name: string;
  email: string | null;
  face_embedding: unknown | null;
  face_image_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Session {
  id: string;
  session_name: string;
  course_name: string | null;
  instructor_name: string | null;
  classroom_id: string | null;
  status: SessionStatus;
  started_at: string | null;
  ended_at: string | null;
  created_at: string;
}

export interface Attendance {
  id: string;
  session_id: string;
  student_id: string;
  marked_at: string;
  confidence_score: number | null;
  student?: Student;
}

export interface EmotionLog {
  id: string;
  session_id: string;
  student_id: string | null;
  emotion: Emotion;
  confidence: number;
  timestamp: string;
  face_image_url: string | null;
  student?: Student;
}

export interface EmotionDistribution {
  engagement: number;
  confusion: number;
  boredom: number;
  frustration: number;
}

export interface SessionAnalytics {
  totalStudents: number;
  attendanceRate: number;
  averageEngagement: number;
  emotionDistribution: EmotionDistribution;
  emotionTimeline: Array<{
    time: string;
    engagement: number;
    confusion: number;
    boredom: number;
    frustration: number;
  }>;
}
