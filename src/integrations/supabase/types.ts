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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      card_fsrs_states: {
        Row: {
          card_id: string
          difficulty: number | null
          due_date: string | null
          last_reviewed_at: string | null
          mode: string
          stability: number | null
          user_id: string
        }
        Insert: {
          card_id: string
          difficulty?: number | null
          due_date?: string | null
          last_reviewed_at?: string | null
          mode: string
          stability?: number | null
          user_id: string
        }
        Update: {
          card_id?: string
          difficulty?: number | null
          due_date?: string | null
          last_reviewed_at?: string | null
          mode?: string
          stability?: number | null
          user_id?: string
        }
        Relationships: []
      }
      review_logs: {
        Row: {
          card_id: string
          d_after: number
          d_before: number | null
          effective_grade: number | null
          grade: number
          id: string
          input_medium: string | null
          interval_days: number
          mode: string
          r_at_review: number | null
          response_ms: number | null
          reviewed_at: string
          s_after: number
          s_before: number | null
          think_ms: number | null
          user_id: string
        }
        Insert: {
          card_id: string
          d_after: number
          d_before?: number | null
          effective_grade?: number | null
          grade: number
          id?: string
          input_medium?: string | null
          interval_days: number
          mode: string
          r_at_review?: number | null
          response_ms?: number | null
          reviewed_at?: string
          s_after: number
          s_before?: number | null
          think_ms?: number | null
          user_id: string
        }
        Update: {
          card_id?: string
          d_after?: number
          d_before?: number | null
          effective_grade?: number | null
          grade?: number
          id?: string
          input_medium?: string | null
          interval_days?: number
          mode?: string
          r_at_review?: number | null
          response_ms?: number | null
          reviewed_at?: string
          s_after?: number
          s_before?: number | null
          think_ms?: number | null
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          eta_history: Json
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          eta_history?: Json
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          eta_history?: Json
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      grammar_items: {
        Row: {
          construction: string | null
          created_at: string
          id: string
          payload: Json
          source: string
          user_id: string
        }
        Insert: {
          construction?: string | null
          created_at?: string
          id: string
          payload: Json
          source: string
          user_id?: string
        }
        Update: {
          construction?: string | null
          created_at?: string
          id?: string
          payload?: Json
          source?: string
          user_id?: string
        }
        Relationships: []
      }
      grammar_logs: {
        Row: {
          answer: string
          answered_at: string
          attempt: number
          construction: string | null
          correct: boolean
          exercise_id: string
          id: string
          kind: string
          response_ms: number | null
          source: string
          user_id: string
        }
        Insert: {
          answer?: string
          answered_at?: string
          attempt?: number
          construction?: string | null
          correct: boolean
          exercise_id: string
          id: string
          kind: string
          response_ms?: number | null
          source: string
          user_id?: string
        }
        Update: {
          answer?: string
          answered_at?: string
          attempt?: number
          construction?: string | null
          correct?: boolean
          exercise_id?: string
          id?: string
          kind?: string
          response_ms?: number | null
          source?: string
          user_id?: string
        }
        Relationships: []
      }
      grammar_states: {
        Row: {
          construction: string
          difficulty: number | null
          due_date: string | null
          last_reviewed_at: string | null
          stability: number | null
          user_id: string
        }
        Insert: {
          construction: string
          difficulty?: number | null
          due_date?: string | null
          last_reviewed_at?: string | null
          stability?: number | null
          user_id?: string
        }
        Update: {
          construction?: string
          difficulty?: number | null
          due_date?: string | null
          last_reviewed_at?: string | null
          stability?: number | null
          user_id?: string
        }
        Relationships: []
      }
      lessons: {
        Row: {
          analysis: Json | null
          duration_s: number | null
          id: string
          started_at: string
          status: string
          topic: string | null
          transcript: string | null
          user_id: string
        }
        Insert: {
          analysis?: Json | null
          duration_s?: number | null
          id?: string
          started_at?: string
          status?: string
          topic?: string | null
          transcript?: string | null
          user_id?: string
        }
        Update: {
          analysis?: Json | null
          duration_s?: number | null
          id?: string
          started_at?: string
          status?: string
          topic?: string | null
          transcript?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sentences: {
        Row: {
          construction: string | null
          created_at: string
          form: string | null
          hint: string | null
          id: string
          it: string
          nl: string
          retired: boolean
          theme: string | null
          user_id: string
          word_ids: string[]
        }
        Insert: {
          construction?: string | null
          created_at?: string
          form?: string | null
          hint?: string | null
          id?: string
          it: string
          nl: string
          retired?: boolean
          theme?: string | null
          user_id?: string
          word_ids?: string[]
        }
        Update: {
          construction?: string | null
          created_at?: string
          form?: string | null
          hint?: string | null
          id?: string
          it?: string
          nl?: string
          retired?: boolean
          theme?: string | null
          user_id?: string
          word_ids?: string[]
        }
        Relationships: []
      }
      study_sessions: {
        Row: {
          client_id: string | null
          completed: boolean
          construction: string | null
          correct: number
          created_at: string
          date: string
          duration: number
          id: string
          incorrect: number
          kind: string
          user_id: string
          words_studied: number
        }
        Insert: {
          client_id?: string | null
          completed?: boolean
          construction?: string | null
          correct?: number
          created_at?: string
          date?: string
          duration?: number
          id?: string
          incorrect?: number
          kind?: string
          user_id: string
          words_studied?: number
        }
        Update: {
          client_id?: string | null
          completed?: boolean
          construction?: string | null
          correct?: number
          created_at?: string
          date?: string
          duration?: number
          id?: string
          incorrect?: number
          kind?: string
          user_id?: string
          words_studied?: number
        }
        Relationships: []
      }
      user_stats: {
        Row: {
          created_at: string
          current_streak: number
          daily_goal: number
          freezes_earned_at_streak: number
          id: string
          last_study_date: string | null
          longest_streak: number
          streak_freezes: number
          total_sessions: number
          total_words_learned: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          current_streak?: number
          daily_goal?: number
          freezes_earned_at_streak?: number
          id?: string
          last_study_date?: string | null
          longest_streak?: number
          streak_freezes?: number
          total_sessions?: number
          total_words_learned?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_streak?: number
          daily_goal?: number
          freezes_earned_at_streak?: number
          id?: string
          last_study_date?: string | null
          longest_streak?: number
          streak_freezes?: number
          total_sessions?: number
          total_words_learned?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      words: {
        Row: {
          auto_translated: boolean
          category: string | null
          consecutive_errors: number
          created_at: string
          ease_factor: number
          example_sentence: string | null
          id: string
          interval: number
          last_review: string | null
          next_review: string
          notes: string | null
          original: string
          part_of_speech: string | null
          phonetic: string | null
          repetitions: number
          status: string
          translation: string
          updated_at: string
          user_id: string
        }
        Insert: {
          auto_translated?: boolean
          category?: string | null
          consecutive_errors?: number
          created_at?: string
          ease_factor?: number
          example_sentence?: string | null
          id?: string
          interval?: number
          last_review?: string | null
          next_review?: string
          notes?: string | null
          original: string
          part_of_speech?: string | null
          phonetic?: string | null
          repetitions?: number
          status?: string
          translation: string
          updated_at?: string
          user_id: string
        }
        Update: {
          auto_translated?: boolean
          category?: string | null
          consecutive_errors?: number
          created_at?: string
          ease_factor?: number
          example_sentence?: string | null
          id?: string
          interval?: number
          last_review?: string | null
          next_review?: string
          notes?: string | null
          original?: string
          part_of_speech?: string | null
          phonetic?: string | null
          repetitions?: number
          status?: string
          translation?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
