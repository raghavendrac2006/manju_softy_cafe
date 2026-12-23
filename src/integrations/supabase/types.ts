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
      bills: {
        Row: {
          bill_number: number
          cancelled_at: string | null
          created_at: string
          draft_quantities: NonNullable<Json>
          id: string
          items: NonNullable<Json>
          paid_at: string | null
          shop_type: string
          status: string
          total: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bill_number?: number
          cancelled_at?: string | null
          created_at?: string
          draft_quantities?: NonNullable<Json>
          id: string
          items?: NonNullable<Json>
          paid_at?: string | null
          shop_type: string
          status?: string
          total?: number
          user_id?: string
        }
        Update: {
          bill_number?: number
          cancelled_at?: string | null
          created_at?: string
          draft_quantities?: NonNullable<Json>
          id?: string
          items?: NonNullable<Json>
          paid_at?: string | null
          shop_type?: string
          status?: string
          total?: number
          user_id?: string
        }
        Relationships: []
      }
      expense_names: {
        Row: {
          category: string
          created_at: string
          last_amount: number
          name: string
          total_spent: number
          usage_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          last_amount?: number
          name: string
          total_spent?: number
          usage_count?: number
          user_id?: string
        }
        Update: {
          category?: string
          created_at?: string
          last_amount?: number
          name?: string
          total_spent?: number
          usage_count?: number
          user_id?: string
        }
        Relationships: []
      }
      expenses: {
        Row: {
          amount: number
          category: string
          created_at: string
          expense_date: string
          id: string
          name: string
          note: string
          shop_type: string
          status: string
          user_id: string
          voided_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          category: string
          created_at?: string
          expense_date: string
          id: string
          name?: string
          note?: string
          shop_type: string
          status?: string
          user_id?: string
          voided_at?: string | null
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          expense_date?: string
          id?: string
          name?: string
          note?: string
          shop_type?: string
          status?: string
          user_id?: string
          voided_at?: string | null
        }
        Relationships: []
      }
      items: {
        Row: {
          archived: boolean
          buy_price: number | null
          category: string
          emoji: string
          grid_order: number
          image_url: string
          in_grid: boolean
          item_key: string
          name: string
          price: number
          shop_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          buy_price?: number | null
          category?: string
          emoji?: string
          grid_order?: number
          image_url?: string
          in_grid?: boolean
          item_key: string
          name: string
          price: number
          shop_type: string
          user_id?: string
        }
        Update: {
          archived?: boolean
          buy_price?: number | null
          category?: string
          emoji?: string
          grid_order?: number
          image_url?: string
          in_grid?: boolean
          item_key?: string
          name?: string
          price?: number
          shop_type?: string
          user_id?: string
        }
        Relationships: []
      }
      shops: {
        Row: {
          created_at: string
          name: string
          shop_type: string
          upi_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          name: string
          shop_type: string
          upi_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          name?: string
          shop_type?: string
          upi_id?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      expense_name_suggestions: {
        Args: Record<PropertyKey, never>
        Returns: {
          category: string
          last_amount: number
          name: string
          total_spent: number
          usage_count: number
        }[]
      }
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
    Enums: {},
  },
} as const
