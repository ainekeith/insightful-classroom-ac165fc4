export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      analysis_rate_limits: {
        Row: {
          requests: number
          scope: string
          window_started_at: string
        }
        Insert: {
          requests?: number
          scope: string
          window_started_at?: string
        }
        Update: {
          requests?: number
          scope?: string
          window_started_at?: string
        }
        Relationships: []
      }
      attendance: {
        Row: {
          confidence_score: number | null
          id: string
          marked_at: string
          session_id: string
          student_id: string
        }
        Insert: {
          confidence_score?: number | null
          id?: string
          marked_at?: string
          session_id: string
          student_id: string
        }
        Update: {
          confidence_score?: number | null
          id?: string
          marked_at?: string
          session_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_reviews: {
        Row: {
          actor_id: string
          created_at: string
          id: string
          outcome: string
          pending_id: string
          session_id: string
          student_id: string | null
        }
        Insert: {
          actor_id: string
          created_at?: string
          id?: string
          outcome: string
          pending_id: string
          session_id: string
          student_id?: string | null
        }
        Update: {
          actor_id?: string
          created_at?: string
          id?: string
          outcome?: string
          pending_id?: string
          session_id?: string
          student_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "attendance_reviews_pending_id_fkey"
            columns: ["pending_id"]
            isOneToOne: false
            referencedRelation: "pending_attendance"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_reviews_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_reviews_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      biometric_preferences: {
        Row: {
          allowed: boolean
          institution_id: string
          student_id: string
          updated_at: string
        }
        Insert: {
          allowed?: boolean
          institution_id: string
          student_id: string
          updated_at?: string
        }
        Update: {
          allowed?: boolean
          institution_id?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "biometric_preferences_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "biometric_preferences_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          created_at: string
          id: string
          message: string
          room_id: string
          sender_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          message: string
          room_id: string
          sender_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          room_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      classrooms: {
        Row: {
          building: string | null
          capacity: number | null
          created_at: string
          department: string | null
          id: string
          institution_id: string | null
          name: string
          room_number: string | null
          updated_at: string
        }
        Insert: {
          building?: string | null
          capacity?: number | null
          created_at?: string
          department?: string | null
          id?: string
          institution_id?: string | null
          name: string
          room_number?: string | null
          updated_at?: string
        }
        Update: {
          building?: string | null
          capacity?: number | null
          created_at?: string
          department?: string | null
          id?: string
          institution_id?: string | null
          name?: string
          room_number?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "classrooms_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      course_enrollments: {
        Row: {
          course_id: string
          role: string
          user_id: string
        }
        Insert: {
          course_id: string
          role: string
          user_id: string
        }
        Update: {
          course_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          code: string
          created_at: string
          id: string
          institution_id: string
          title: string
        }
        Insert: {
          code: string
          created_at?: string
          id?: string
          institution_id: string
          title: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          institution_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "courses_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      emotion_logs: {
        Row: {
          confidence: number
          emotion: string
          face_image_url: string | null
          id: string
          model_version: string | null
          participant_identity: string | null
          request_id: string | null
          session_id: string
          student_id: string | null
          timestamp: string
        }
        Insert: {
          confidence: number
          emotion: string
          face_image_url?: string | null
          id?: string
          model_version?: string | null
          participant_identity?: string | null
          request_id?: string | null
          session_id: string
          student_id?: string | null
          timestamp?: string
        }
        Update: {
          confidence?: number
          emotion?: string
          face_image_url?: string | null
          id?: string
          model_version?: string | null
          participant_identity?: string | null
          request_id?: string | null
          session_id?: string
          student_id?: string | null
          timestamp?: string
        }
        Relationships: [
          {
            foreignKeyName: "emotion_logs_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "emotion_logs_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      institution_audit: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: Json
          id: string
          institution_id: string
          subject_id: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: Json
          id?: string
          institution_id: string
          subject_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: Json
          id?: string
          institution_id?: string
          subject_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "institution_audit_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      institution_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          created_by: string
          email: string
          expires_at: string
          id: string
          institution_id: string
          revoked_at: string | null
          role: string
          student_id: string | null
          token_hash: string
        }
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          created_by: string
          email: string
          expires_at?: string
          id?: string
          institution_id: string
          revoked_at?: string | null
          role: string
          student_id?: string | null
          token_hash: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          created_by?: string
          email?: string
          expires_at?: string
          id?: string
          institution_id?: string
          revoked_at?: string | null
          role?: string
          student_id?: string | null
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "institution_invitations_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "institution_invitations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      institution_memberships: {
        Row: {
          institution_id: string
          role: string
          user_id: string
        }
        Insert: {
          institution_id: string
          role: string
          user_id: string
        }
        Update: {
          institution_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "institution_memberships_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      institution_owner_claims: {
        Row: {
          claimed_at: string | null
          claimed_by: string | null
          created_at: string
          email: string
          institution_id: string
        }
        Insert: {
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          email: string
          institution_id: string
        }
        Update: {
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          email?: string
          institution_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "institution_owner_claims_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: true
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      institution_privacy_policy: {
        Row: {
          expression_retention_days: number
          institution_id: string
          retention_enabled: boolean
        }
        Insert: {
          expression_retention_days?: number
          institution_id: string
          retention_enabled?: boolean
        }
        Update: {
          expression_retention_days?: number
          institution_id?: string
          retention_enabled?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "institution_privacy_policy_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: true
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      institutions: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      live_connection_events: {
        Row: {
          event_id: string
          event_kind: string
          occurred_at: string
          participant_identity: string | null
          participant_sid: string | null
          received_at: string
          room_sid: string
          session_id: string
        }
        Insert: {
          event_id: string
          event_kind: string
          occurred_at: string
          participant_identity?: string | null
          participant_sid?: string | null
          received_at?: string
          room_sid: string
          session_id: string
        }
        Update: {
          event_id?: string
          event_kind?: string
          occurred_at?: string
          participant_identity?: string | null
          participant_sid?: string | null
          received_at?: string
          room_sid?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_connection_events_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      live_participants: {
        Row: {
          id: string
          joined_at: string
          left_at: string | null
          role: string
          room_id: string
          user_id: string
        }
        Insert: {
          id?: string
          joined_at?: string
          left_at?: string | null
          role: string
          room_id: string
          user_id: string
        }
        Update: {
          id?: string
          joined_at?: string
          left_at?: string | null
          role?: string
          room_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_participants_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      live_rooms: {
        Row: {
          created_at: string
          id: string
          recording_url: string | null
          room_name: string
          session_id: string
          status: string
        }
        Insert: {
          created_at?: string
          id?: string
          recording_url?: string | null
          room_name: string
          session_id: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          recording_url?: string | null
          room_name?: string
          session_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_rooms_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      pending_attendance: {
        Row: {
          created_at: string
          display_name: string
          id: string
          resolved_at: string | null
          resolved_by: string | null
          resolved_student_id: string | null
          session_id: string
          source: string
          status: string
          student_code: string | null
        }
        Insert: {
          created_at?: string
          display_name: string
          id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          resolved_student_id?: string | null
          session_id: string
          source?: string
          status?: string
          student_code?: string | null
        }
        Update: {
          created_at?: string
          display_name?: string
          id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          resolved_student_id?: string | null
          session_id?: string
          source?: string
          status?: string
          student_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pending_attendance_resolved_student_id_fkey"
            columns: ["resolved_student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pending_attendance_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      privacy_deletion_jobs: {
        Row: {
          completed_at: string | null
          created_at: string
          id: string
          institution_id: string
          object_path: string
          requested_by: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          id?: string
          institution_id: string
          object_path: string
          requested_by: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          id?: string
          institution_id?: string
          object_path?: string
          requested_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "privacy_deletion_jobs_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      session_invites: {
        Row: {
          created_at: string
          created_by: string
          expires_at: string
          id: string
          invite_code: string
          invited_email: string | null
          revoked_at: string | null
          session_id: string
        }
        Insert: {
          created_at?: string
          created_by: string
          expires_at?: string
          id?: string
          invite_code?: string
          invited_email?: string | null
          revoked_at?: string | null
          session_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          invite_code?: string
          invited_email?: string | null
          revoked_at?: string | null
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_invites_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      session_members: {
        Row: {
          role: string
          session_id: string
          student_id: string | null
          user_id: string
        }
        Insert: {
          role: string
          session_id: string
          student_id?: string | null
          user_id: string
        }
        Update: {
          role?: string
          session_id?: string
          student_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_members_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_members_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      sessions: {
        Row: {
          classroom_id: string | null
          course_id: string | null
          course_name: string | null
          created_at: string
          created_by: string | null
          ended_at: string | null
          id: string
          institution_id: string | null
          instructor_name: string | null
          session_name: string
          started_at: string | null
          status: string
        }
        Insert: {
          classroom_id?: string | null
          course_id?: string | null
          course_name?: string | null
          created_at?: string
          created_by?: string | null
          ended_at?: string | null
          id?: string
          institution_id?: string | null
          instructor_name?: string | null
          session_name: string
          started_at?: string | null
          status?: string
        }
        Update: {
          classroom_id?: string | null
          course_id?: string | null
          course_name?: string | null
          created_at?: string
          created_by?: string | null
          ended_at?: string | null
          id?: string
          institution_id?: string | null
          instructor_name?: string | null
          session_name?: string
          started_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "sessions_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      students: {
        Row: {
          created_at: string
          email: string | null
          face_embedding: Json | null
          face_image_url: string | null
          first_name: string
          id: string
          institution_id: string | null
          last_name: string
          student_code: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          email?: string | null
          face_embedding?: Json | null
          face_image_url?: string | null
          first_name: string
          id?: string
          institution_id?: string | null
          last_name: string
          student_code: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          face_embedding?: Json | null
          face_image_url?: string | null
          first_name?: string
          id?: string
          institution_id?: string | null
          last_name?: string
          student_code?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "students_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      timetable_entries: {
        Row: {
          course_id: string
          ends_at: string
          id: string
          session_id: string | null
          starts_at: string
          time_zone: string
        }
        Insert: {
          course_id: string
          ends_at: string
          id?: string
          session_id?: string | null
          starts_at: string
          time_zone?: string
        }
        Update: {
          course_id?: string
          ends_at?: string
          id?: string
          session_id?: string | null
          starts_at?: string
          time_zone?: string
        }
        Relationships: [
          {
            foreignKeyName: "timetable_entries_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timetable_entries_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_institution_invitation: {
        Args: { invite_token: string }
        Returns: string
      }
      apply_institution_retention: { Args: { target: string }; Returns: number }
      can_access_session: { Args: { target: string }; Returns: boolean }
      can_manage_session: { Args: { target: string }; Returns: boolean }
      can_read_course: { Args: { target: string }; Returns: boolean }
      change_institution_member: {
        Args: { member: string; new_role?: string; target: string }
        Returns: undefined
      }
      close_class: { Args: { target: string }; Returns: undefined }
      consume_analysis_budget: {
        Args: {
          max_requests: number
          rate_scope: string
          window_seconds: number
        }
        Returns: boolean
      }
      create_institution: {
        Args: { institution_name: string }
        Returns: string
      }
      default_institution_id: { Args: never; Returns: string }
      enroll_course_member: {
        Args: {
          enrollment_role: string
          member: string
          remove_member?: boolean
          target: string
        }
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      import_institution_roster: {
        Args: { rows: Json; target: string }
        Returns: Json
      }
      institution_members: {
        Args: { target: string }
        Returns: {
          display_name: string
          email: string
          role: string
          student_id: string
          user_id: string
        }[]
      }
      invite_institution_member: {
        Args: {
          member_email: string
          member_name?: string
          member_role: string
          student_code?: string
          target: string
        }
        Returns: Json
      }
      is_institution_admin: { Args: { target: string }; Returns: boolean }
      is_institution_staff: { Args: { target: string }; Returns: boolean }
      is_room_host: {
        Args: { _room_id: string; _user_id: string }
        Returns: boolean
      }
      is_room_participant: {
        Args: { _room_id: string; _user_id: string }
        Returns: boolean
      }
      list_institution_invitations: {
        Args: { target: string }
        Returns: {
          accepted_at: string
          email: string
          expires_at: string
          id: string
          revoked_at: string
          role: string
        }[]
      }
      my_institutions: {
        Args: never
        Returns: {
          id: string
          name: string
          role: string
        }[]
      }
      my_learning_record: { Args: { target: string }; Returns: Json }
      resolve_pending_attendance: {
        Args: { approved: boolean; matched_student?: string; target: string }
        Returns: undefined
      }
      revoke_institution_invitation: {
        Args: { target: string }
        Returns: undefined
      }
      schedule_course_class: {
        Args: {
          ends: string
          starts: string
          target: string
          title: string
          zone?: string
        }
        Returns: string
      }
      session_emotion_summary: { Args: { target: string }; Returns: Json }
      set_biometric_preference: {
        Args: { allow_processing: boolean; target: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "instructor" | "student"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "instructor", "student"],
    },
  },
} as const
