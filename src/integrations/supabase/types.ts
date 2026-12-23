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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      ai_reports: {
        Row: {
          ai_generated: boolean
          care_plan_id: string | null
          content: NonNullable<Json>
          created_at: string
          doctor_id: string
          doctor_notes: string
          id: string
          model: string
          patient_id: string
          period_end: string
          period_start: string
          reviewed_at: string | null
          stats: NonNullable<Json>
          status: string
        }
        ComputedFields: never
        Insert: {
          ai_generated?: boolean
          care_plan_id?: string | null
          content?: NonNullable<Json>
          created_at?: string
          doctor_id: string
          doctor_notes?: string
          id?: string
          model?: string
          patient_id: string
          period_end: string
          period_start: string
          reviewed_at?: string | null
          stats?: NonNullable<Json>
          status?: string
        }
        Update: {
          ai_generated?: boolean
          care_plan_id?: string | null
          content?: NonNullable<Json>
          created_at?: string
          doctor_id?: string
          doctor_notes?: string
          id?: string
          model?: string
          patient_id?: string
          period_end?: string
          period_start?: string
          reviewed_at?: string | null
          stats?: NonNullable<Json>
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_reports_care_plan_id_fkey"
            columns: ["care_plan_id"]
            isOneToOne: false
            referencedRelation: "care_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_reports_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      appointments: {
        Row: {
          created_at: string
          doctor_id: string
          duration_minutes: number
          id: string
          notes: string
          patient_id: string
          reason: string
          scheduled_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          doctor_id: string
          duration_minutes?: number
          id?: string
          notes?: string
          patient_id: string
          reason?: string
          scheduled_at: string
          status?: string
        }
        Update: {
          created_at?: string
          doctor_id?: string
          duration_minutes?: number
          id?: string
          notes?: string
          patient_id?: string
          reason?: string
          scheduled_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointments_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      assistant_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          role: string
          scope_patient_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          role: string
          scope_patient_id?: string | null
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          role?: string
          scope_patient_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assistant_messages_scope_patient_id_fkey"
            columns: ["scope_patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity: string
          id: string
          new_data: Json | null
          old_data: Json | null
          patient_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity: string
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          patient_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity?: string
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          patient_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      care_plans: {
        Row: {
          activity_guidance: string
          breakfast_time: string | null
          created_at: string
          daily_calorie_target: number | null
          diagnosis: string
          diet_guidance: string
          dinner_time: string | null
          doctor_id: string
          follow_up_date: string | null
          id: string
          lunch_time: string | null
          notes: string
          patient_id: string
          snack_time: string | null
          start_date: string
          status: string
          target_diastolic_max: number | null
          target_glucose_max: number | null
          target_heart_rate_max: number | null
          target_sleep_hours_min: number | null
          target_spo2_min: number | null
          target_steps_min: number | null
          target_systolic_max: number | null
          title: string
        }
        ComputedFields: never
        Insert: {
          activity_guidance?: string
          breakfast_time?: string | null
          created_at?: string
          daily_calorie_target?: number | null
          diagnosis?: string
          diet_guidance?: string
          dinner_time?: string | null
          doctor_id: string
          follow_up_date?: string | null
          id?: string
          lunch_time?: string | null
          notes?: string
          patient_id: string
          snack_time?: string | null
          start_date?: string
          status?: string
          target_diastolic_max?: number | null
          target_glucose_max?: number | null
          target_heart_rate_max?: number | null
          target_sleep_hours_min?: number | null
          target_spo2_min?: number | null
          target_steps_min?: number | null
          target_systolic_max?: number | null
          title: string
        }
        Update: {
          activity_guidance?: string
          breakfast_time?: string | null
          created_at?: string
          daily_calorie_target?: number | null
          diagnosis?: string
          diet_guidance?: string
          dinner_time?: string | null
          doctor_id?: string
          follow_up_date?: string | null
          id?: string
          lunch_time?: string | null
          notes?: string
          patient_id?: string
          snack_time?: string | null
          start_date?: string
          status?: string
          target_diastolic_max?: number | null
          target_glucose_max?: number | null
          target_heart_rate_max?: number | null
          target_sleep_hours_min?: number | null
          target_spo2_min?: number | null
          target_steps_min?: number | null
          target_systolic_max?: number | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "care_plans_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      doctor_invites: {
        Row: {
          created_at: string
          email: string
          invited_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          invited_by?: string
        }
        Update: {
          created_at?: string
          email?: string
          invited_by?: string
        }
        Relationships: []
      }
      health_measurements: {
        Row: {
          created_at: string
          id: string
          measured_at: string
          metric: string
          note: string
          patient_id: string
          source: string
          unit: string
          value: number
          value2: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          measured_at?: string
          metric: string
          note?: string
          patient_id: string
          source?: string
          unit: string
          value: number
          value2?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          measured_at?: string
          metric?: string
          note?: string
          patient_id?: string
          source?: string
          unit?: string
          value?: number
          value2?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "health_measurements_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      meal_logs: {
        Row: {
          calories: number | null
          carbs_g: number | null
          created_at: string
          description: string
          fat_g: number | null
          fiber_g: number | null
          food_items: NonNullable<Json>
          id: string
          log_date: string
          meal_type: string
          patient_id: string
          photo_path: string | null
          protein_g: number | null
          source: string
          sugar_g: number | null
        }
        ComputedFields: never
        Insert: {
          calories?: number | null
          carbs_g?: number | null
          created_at?: string
          description: string
          fat_g?: number | null
          fiber_g?: number | null
          food_items?: NonNullable<Json>
          id?: string
          log_date?: string
          meal_type: string
          patient_id: string
          photo_path?: string | null
          protein_g?: number | null
          source?: string
          sugar_g?: number | null
        }
        Update: {
          calories?: number | null
          carbs_g?: number | null
          created_at?: string
          description?: string
          fat_g?: number | null
          fiber_g?: number | null
          food_items?: NonNullable<Json>
          id?: string
          log_date?: string
          meal_type?: string
          patient_id?: string
          photo_path?: string | null
          protein_g?: number | null
          source?: string
          sugar_g?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "meal_logs_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      medication_logs: {
        Row: {
          id: string
          log_date: string
          logged_at: string
          note: string
          patient_id: string
          prescription_id: string
          scheduled_time: string
          status: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          log_date: string
          logged_at?: string
          note?: string
          patient_id: string
          prescription_id: string
          scheduled_time: string
          status: string
        }
        Update: {
          id?: string
          log_date?: string
          logged_at?: string
          note?: string
          patient_id?: string
          prescription_id?: string
          scheduled_time?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "medication_logs_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medication_logs_prescription_id_fkey"
            columns: ["prescription_id"]
            isOneToOne: false
            referencedRelation: "prescriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          dedupe_key: string | null
          event_at: string | null
          id: string
          kind: string
          link: string
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          dedupe_key?: string | null
          event_at?: string | null
          id?: string
          kind?: string
          link?: string
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          dedupe_key?: string | null
          event_at?: string | null
          id?: string
          kind?: string
          link?: string
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      patient_settings: {
        Row: {
          browser_notifications: boolean
          consent_at: string | null
          meal_reminders: boolean
          medication_reminders: boolean
          patient_id: string
          quiet_during_sleep: boolean
          sleep_time: string
          sound: boolean
          updated_at: string
          wake_time: string
        }
        ComputedFields: never
        Insert: {
          browser_notifications?: boolean
          consent_at?: string | null
          meal_reminders?: boolean
          medication_reminders?: boolean
          patient_id: string
          quiet_during_sleep?: boolean
          sleep_time?: string
          sound?: boolean
          updated_at?: string
          wake_time?: string
        }
        Update: {
          browser_notifications?: boolean
          consent_at?: string | null
          meal_reminders?: boolean
          medication_reminders?: boolean
          patient_id?: string
          quiet_during_sleep?: boolean
          sleep_time?: string
          sound?: boolean
          updated_at?: string
          wake_time?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_settings_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: true
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_summaries: {
        Row: {
          ai_generated: boolean
          content: NonNullable<Json>
          created_at: string
          doctor_id: string
          model: string
          patient_id: string
        }
        ComputedFields: never
        Insert: {
          ai_generated?: boolean
          content?: NonNullable<Json>
          created_at?: string
          doctor_id: string
          model?: string
          patient_id: string
        }
        Update: {
          ai_generated?: boolean
          content?: NonNullable<Json>
          created_at?: string
          doctor_id?: string
          model?: string
          patient_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_summaries_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: true
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      patients: {
        Row: {
          allergies: string
          blood_group: string | null
          chronic_conditions: string
          created_at: string
          date_of_birth: string | null
          diagnosis: string
          doctor_id: string
          email: string
          emergency_contact: string
          full_name: string
          id: string
          is_demo: boolean
          medical_history: string
          phone: string | null
          sex: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allergies?: string
          blood_group?: string | null
          chronic_conditions?: string
          created_at?: string
          date_of_birth?: string | null
          diagnosis?: string
          doctor_id: string
          email: string
          emergency_contact?: string
          full_name: string
          id?: string
          is_demo?: boolean
          medical_history?: string
          phone?: string | null
          sex?: string | null
          user_id: string
        }
        Update: {
          allergies?: string
          blood_group?: string | null
          chronic_conditions?: string
          created_at?: string
          date_of_birth?: string | null
          diagnosis?: string
          doctor_id?: string
          email?: string
          emergency_contact?: string
          full_name?: string
          id?: string
          is_demo?: boolean
          medical_history?: string
          phone?: string | null
          sex?: string | null
          user_id?: string
        }
        Relationships: []
      }
      prescriptions: {
        Row: {
          active: boolean
          care_plan_id: string
          created_at: string
          dosage: string
          end_date: string | null
          food_timing: string
          frequency: string
          id: string
          instructions: string
          medication_name: string
          patient_id: string
          schedule_times: string[]
          start_date: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          care_plan_id: string
          created_at?: string
          dosage: string
          end_date?: string | null
          food_timing?: string
          frequency?: string
          id?: string
          instructions?: string
          medication_name: string
          patient_id: string
          schedule_times?: string[]
          start_date?: string
        }
        Update: {
          active?: boolean
          care_plan_id?: string
          created_at?: string
          dosage?: string
          end_date?: string | null
          food_timing?: string
          frequency?: string
          id?: string
          instructions?: string
          medication_name?: string
          patient_id?: string
          schedule_times?: string[]
          start_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "prescriptions_care_plan_id_fkey"
            columns: ["care_plan_id"]
            isOneToOne: false
            referencedRelation: "care_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescriptions_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          full_name: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string
          full_name?: string
          id: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string
          id?: string
        }
        Relationships: []
      }
      symptom_logs: {
        Row: {
          created_at: string
          id: string
          log_date: string
          notes: string
          patient_id: string
          severity: number
          symptom: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          log_date?: string
          notes?: string
          patient_id: string
          severity: number
          symptom: string
        }
        Update: {
          created_at?: string
          id?: string
          log_date?: string
          notes?: string
          patient_id?: string
          severity?: number
          symptom?: string
        }
        Relationships: [
          {
            foreignKeyName: "symptom_logs_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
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
        ComputedFields: never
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
      weekly_reports: {
        Row: {
          ai_generated: boolean
          content: NonNullable<Json>
          created_at: string
          doctor_id: string
          id: string
          model: string
          patient_id: string
          prev_stats: Json | null
          stats: NonNullable<Json>
          week_end: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          ai_generated?: boolean
          content?: NonNullable<Json>
          created_at?: string
          doctor_id: string
          id?: string
          model?: string
          patient_id: string
          prev_stats?: Json | null
          stats?: NonNullable<Json>
          week_end: string
          week_start: string
        }
        Update: {
          ai_generated?: boolean
          content?: NonNullable<Json>
          created_at?: string
          doctor_id?: string
          id?: string
          model?: string
          patient_id?: string
          prev_stats?: Json | null
          stats?: NonNullable<Json>
          week_end?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_reports_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      notify_user: {
        Args: {
          _body: string
          _dedupe: string
          _event_at: string
          _kind: string
          _link: string
          _title: string
          _user: string
        }
        Returns: undefined
      }
      signup_role: {
        Args: { _email: string; _meta_role: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
    }
    Enums: {
      app_role: "doctor" | "patient"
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
      app_role: ["doctor", "patient"],
    },
  },
} as const
