export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      audit_logs: {
        Row: {
          changed_by: string | null;
          created_at: string;
          field_changed: string;
          goal_id: string | null;
          id: string;
          new_value: string | null;
          old_value: string | null;
          reason: string | null;
        };
        Insert: {
          changed_by?: string | null;
          created_at?: string;
          field_changed: string;
          goal_id?: string | null;
          id?: string;
          new_value?: string | null;
          old_value?: string | null;
          reason?: string | null;
        };
        Update: {
          changed_by?: string | null;
          created_at?: string;
          field_changed?: string;
          goal_id?: string | null;
          id?: string;
          new_value?: string | null;
          old_value?: string | null;
          reason?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "audit_logs_changed_by_fkey";
            columns: ["changed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "audit_logs_goal_id_fkey";
            columns: ["goal_id"];
            isOneToOne: false;
            referencedRelation: "goals";
            referencedColumns: ["id"];
          },
        ];
      };
      checkin_comments: {
        Row: {
          created_at: string;
          goal_update_id: string;
          id: string;
          manager_id: string;
          structured_comment: string;
        };
        Insert: {
          created_at?: string;
          goal_update_id: string;
          id?: string;
          manager_id: string;
          structured_comment: string;
        };
        Update: {
          created_at?: string;
          goal_update_id?: string;
          id?: string;
          manager_id?: string;
          structured_comment?: string;
        };
        Relationships: [
          {
            foreignKeyName: "checkin_comments_goal_update_id_fkey";
            columns: ["goal_update_id"];
            isOneToOne: false;
            referencedRelation: "goal_updates";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "checkin_comments_manager_id_fkey";
            columns: ["manager_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      cycle_config: {
        Row: {
          current_cycle_year: number;
          goal_creation_end: string;
          goal_creation_start: string;
          id: number;
          q1_end: string;
          q1_start: string;
          q2_end: string;
          q2_start: string;
          q3_end: string;
          q3_start: string;
          q4_end: string;
          q4_start: string;
          updated_at: string;
        };
        Insert: {
          current_cycle_year: number;
          goal_creation_end: string;
          goal_creation_start: string;
          id?: number;
          q1_end: string;
          q1_start: string;
          q2_end: string;
          q2_start: string;
          q3_end: string;
          q3_start: string;
          q4_end: string;
          q4_start: string;
          updated_at?: string;
        };
        Update: {
          current_cycle_year?: number;
          goal_creation_end?: string;
          goal_creation_start?: string;
          id?: number;
          q1_end?: string;
          q1_start?: string;
          q2_end?: string;
          q2_start?: string;
          q3_end?: string;
          q3_start?: string;
          q4_end?: string;
          q4_start?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      goal_updates: {
        Row: {
          actual_date: string | null;
          actual_value: number | null;
          comment: string | null;
          created_at: string;
          goal_id: string;
          id: string;
          quarter: Database["public"]["Enums"]["quarter"];
          status_selection: string;
          updated_at: string;
          updated_by: string;
          year: number;
        };
        Insert: {
          actual_date?: string | null;
          actual_value?: number | null;
          comment?: string | null;
          created_at?: string;
          goal_id: string;
          id?: string;
          quarter: Database["public"]["Enums"]["quarter"];
          status_selection: string;
          updated_at?: string;
          updated_by: string;
          year: number;
        };
        Update: {
          actual_date?: string | null;
          actual_value?: number | null;
          comment?: string | null;
          created_at?: string;
          goal_id?: string;
          id?: string;
          quarter?: Database["public"]["Enums"]["quarter"];
          status_selection?: string;
          updated_at?: string;
          updated_by?: string;
          year?: number;
        };
        Relationships: [
          {
            foreignKeyName: "goal_updates_goal_id_fkey";
            columns: ["goal_id"];
            isOneToOne: false;
            referencedRelation: "goals";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "goal_updates_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      goals: {
        Row: {
          created_at: string;
          description: string | null;
          employee_id: string;
          id: string;
          is_shared: boolean;
          primary_owner_id: string | null;
          shared_from_goal_id: string | null;
          status: Database["public"]["Enums"]["goal_status"];
          target_date: string | null;
          target_value: number | null;
          thrust_area_id: number;
          title: string;
          uom: Database["public"]["Enums"]["goal_uom"];
          updated_at: string;
          weightage: number;
        };
        Insert: {
          created_at?: string;
          description?: string | null;
          employee_id: string;
          id?: string;
          is_shared?: boolean;
          primary_owner_id?: string | null;
          shared_from_goal_id?: string | null;
          status?: Database["public"]["Enums"]["goal_status"];
          target_date?: string | null;
          target_value?: number | null;
          thrust_area_id: number;
          title: string;
          uom: Database["public"]["Enums"]["goal_uom"];
          updated_at?: string;
          weightage: number;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          employee_id?: string;
          id?: string;
          is_shared?: boolean;
          primary_owner_id?: string | null;
          shared_from_goal_id?: string | null;
          status?: Database["public"]["Enums"]["goal_status"];
          target_date?: string | null;
          target_value?: number | null;
          thrust_area_id?: number;
          title?: string;
          uom?: Database["public"]["Enums"]["goal_uom"];
          updated_at?: string;
          weightage?: number;
        };
        Relationships: [
          {
            foreignKeyName: "goals_employee_id_fkey";
            columns: ["employee_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "goals_primary_owner_id_fkey";
            columns: ["primary_owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "goals_shared_from_goal_id_fkey";
            columns: ["shared_from_goal_id"];
            isOneToOne: false;
            referencedRelation: "goals";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "goals_thrust_area_id_fkey";
            columns: ["thrust_area_id"];
            isOneToOne: false;
            referencedRelation: "thrust_areas";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          email: string;
          full_name: string | null;
          id: string;
          manager_id: string | null;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          email: string;
          full_name?: string | null;
          id: string;
          manager_id?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          email?: string;
          full_name?: string | null;
          id?: string;
          manager_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_manager_id_fkey";
            columns: ["manager_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      thrust_areas: {
        Row: {
          created_at: string;
          id: number;
          name: string;
        };
        Insert: {
          created_at?: string;
          id?: number;
          name: string;
        };
        Update: {
          created_at?: string;
          id?: number;
          name?: string;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          created_at: string;
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      get_manager_id: { Args: { _user_id: string }; Returns: string };
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
      is_manager_of: {
        Args: { _employee: string; _manager: string };
        Returns: boolean;
      };
    };
    Enums: {
      app_role: "employee" | "manager" | "admin";
      goal_status: "draft" | "pending_approval" | "approved" | "rejected";
      goal_uom: "numeric" | "percentage" | "timeline" | "zero";
      quarter: "Q1" | "Q2" | "Q3" | "Q4";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["employee", "manager", "admin"],
      goal_status: ["draft", "pending_approval", "approved", "rejected"],
      goal_uom: ["numeric", "percentage", "timeline", "zero"],
      quarter: ["Q1", "Q2", "Q3", "Q4"],
    },
  },
} as const;
