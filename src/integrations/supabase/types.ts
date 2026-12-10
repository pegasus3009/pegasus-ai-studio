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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      ad_excluded_routes: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean | null
          route: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean | null
          route: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean | null
          route?: string
          updated_at?: string
        }
        Relationships: []
      }
      ad_impressions: {
        Row: {
          ad_unit_id: string | null
          country: string | null
          created_at: string
          device_type: string | null
          id: string
          page_url: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          ad_unit_id?: string | null
          country?: string | null
          created_at?: string
          device_type?: string | null
          id?: string
          page_url?: string | null
          user_id?: string | null
        }
        Update: {
          ad_unit_id?: string | null
          country?: string | null
          created_at?: string
          device_type?: string | null
          id?: string
          page_url?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ad_impressions_ad_unit_id_fkey"
            columns: ["ad_unit_id"]
            isOneToOne: false
            referencedRelation: "ad_units"
            referencedColumns: ["id"]
          },
        ]
      }
      ad_network_configs: {
        Row: {
          account_email: string | null
          created_at: string
          daily_clicks: number | null
          daily_impressions: number | null
          daily_revenue: number | null
          id: string
          is_approved: boolean | null
          is_enabled: boolean | null
          last_stats_update: string | null
          monthly_clicks: number | null
          monthly_impressions: number | null
          monthly_revenue: number | null
          network: Database["public"]["Enums"]["ad_network"]
          priority: number | null
          publisher_id: string | null
          settings: Json | null
          updated_at: string
          verification_code: string | null
        }
        ComputedFields: never
        Insert: {
          account_email?: string | null
          created_at?: string
          daily_clicks?: number | null
          daily_impressions?: number | null
          daily_revenue?: number | null
          id?: string
          is_approved?: boolean | null
          is_enabled?: boolean | null
          last_stats_update?: string | null
          monthly_clicks?: number | null
          monthly_impressions?: number | null
          monthly_revenue?: number | null
          network: Database["public"]["Enums"]["ad_network"]
          priority?: number | null
          publisher_id?: string | null
          settings?: Json | null
          updated_at?: string
          verification_code?: string | null
        }
        Update: {
          account_email?: string | null
          created_at?: string
          daily_clicks?: number | null
          daily_impressions?: number | null
          daily_revenue?: number | null
          id?: string
          is_approved?: boolean | null
          is_enabled?: boolean | null
          last_stats_update?: string | null
          monthly_clicks?: number | null
          monthly_impressions?: number | null
          monthly_revenue?: number | null
          network?: Database["public"]["Enums"]["ad_network"]
          priority?: number | null
          publisher_id?: string | null
          settings?: Json | null
          updated_at?: string
          verification_code?: string | null
        }
        Relationships: []
      }
      ad_network_daily_stats: {
        Row: {
          clicks: number | null
          country: string | null
          created_at: string | null
          ctr: number | null
          ecpm: number | null
          id: string
          impressions: number | null
          network: Database["public"]["Enums"]["ad_network"]
          revenue: number | null
          stat_date: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          clicks?: number | null
          country?: string | null
          created_at?: string | null
          ctr?: number | null
          ecpm?: number | null
          id?: string
          impressions?: number | null
          network: Database["public"]["Enums"]["ad_network"]
          revenue?: number | null
          stat_date?: string
          updated_at?: string | null
        }
        Update: {
          clicks?: number | null
          country?: string | null
          created_at?: string | null
          ctr?: number | null
          ecpm?: number | null
          id?: string
          impressions?: number | null
          network?: Database["public"]["Enums"]["ad_network"]
          revenue?: number | null
          stat_date?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      ad_units: {
        Row: {
          ad_code: string | null
          ad_slot_id: string | null
          clicks: number | null
          created_at: string
          display_order: number | null
          height: number | null
          id: string
          impressions: number | null
          is_enabled: boolean | null
          is_responsive: boolean | null
          name: string
          network: Database["public"]["Enums"]["ad_network"]
          position: Database["public"]["Enums"]["ad_position"]
          revenue: number | null
          target_countries: string[] | null
          target_pages: string[] | null
          updated_at: string
          width: number | null
        }
        ComputedFields: never
        Insert: {
          ad_code?: string | null
          ad_slot_id?: string | null
          clicks?: number | null
          created_at?: string
          display_order?: number | null
          height?: number | null
          id?: string
          impressions?: number | null
          is_enabled?: boolean | null
          is_responsive?: boolean | null
          name: string
          network: Database["public"]["Enums"]["ad_network"]
          position: Database["public"]["Enums"]["ad_position"]
          revenue?: number | null
          target_countries?: string[] | null
          target_pages?: string[] | null
          updated_at?: string
          width?: number | null
        }
        Update: {
          ad_code?: string | null
          ad_slot_id?: string | null
          clicks?: number | null
          created_at?: string
          display_order?: number | null
          height?: number | null
          id?: string
          impressions?: number | null
          is_enabled?: boolean | null
          is_responsive?: boolean | null
          name?: string
          network?: Database["public"]["Enums"]["ad_network"]
          position?: Database["public"]["Enums"]["ad_position"]
          revenue?: number | null
          target_countries?: string[] | null
          target_pages?: string[] | null
          updated_at?: string
          width?: number | null
        }
        Relationships: []
      }
      ai_assistant_config: {
        Row: {
          assistant_name: string
          avatar_url: string | null
          created_at: string
          custom_instructions: string | null
          id: string
          personality: string | null
          pronouns: string | null
          reference_image_url: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assistant_name?: string
          avatar_url?: string | null
          created_at?: string
          custom_instructions?: string | null
          id?: string
          personality?: string | null
          pronouns?: string | null
          reference_image_url?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          assistant_name?: string
          avatar_url?: string | null
          created_at?: string
          custom_instructions?: string | null
          id?: string
          personality?: string | null
          pronouns?: string | null
          reference_image_url?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_chat_history: {
        Row: {
          content: string
          created_at: string
          id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          role: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_favorite_prompts: {
        Row: {
          category: string | null
          created_at: string
          id: string
          prompt_text: string
          title: string | null
          updated_at: string
          usage_count: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          id?: string
          prompt_text: string
          title?: string | null
          updated_at?: string
          usage_count?: number | null
          user_id: string
        }
        Update: {
          category?: string | null
          created_at?: string
          id?: string
          prompt_text?: string
          title?: string | null
          updated_at?: string
          usage_count?: number | null
          user_id?: string
        }
        Relationships: []
      }
      ai_generated_images: {
        Row: {
          created_at: string
          id: string
          image_url: string
          is_public: boolean | null
          prompt: string
          reference_image_url: string | null
          share_token: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image_url: string
          is_public?: boolean | null
          prompt: string
          reference_image_url?: string | null
          share_token?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string
          is_public?: boolean | null
          prompt?: string
          reference_image_url?: string | null
          share_token?: string | null
          user_id?: string
        }
        Relationships: []
      }
      badges: {
        Row: {
          category: string
          created_at: string
          description: string
          description_vi: string
          display_order: number
          icon: string
          id: string
          is_active: boolean
          name: string
          name_vi: string
          requirement_type: string
          requirement_value: number
          xp_reward: number
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          description: string
          description_vi: string
          display_order?: number
          icon: string
          id?: string
          is_active?: boolean
          name: string
          name_vi: string
          requirement_type: string
          requirement_value?: number
          xp_reward?: number
        }
        Update: {
          category?: string
          created_at?: string
          description?: string
          description_vi?: string
          display_order?: number
          icon?: string
          id?: string
          is_active?: boolean
          name?: string
          name_vi?: string
          requirement_type?: string
          requirement_value?: number
          xp_reward?: number
        }
        Relationships: []
      }
      banners: {
        Row: {
          content: string
          created_at: string
          created_by: string | null
          end_date: string | null
          id: string
          is_active: boolean
          link_text: string | null
          link_url: string | null
          priority: number
          start_date: string
          target_countries: string[] | null
          title: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          created_by?: string | null
          end_date?: string | null
          id?: string
          is_active?: boolean
          link_text?: string | null
          link_url?: string | null
          priority?: number
          start_date?: string
          target_countries?: string[] | null
          title: string
          type?: string
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string | null
          end_date?: string | null
          id?: string
          is_active?: boolean
          link_text?: string | null
          link_url?: string | null
          priority?: number
          start_date?: string
          target_countries?: string[] | null
          title?: string
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      collection_items: {
        Row: {
          added_at: string
          added_by: string | null
          collection_id: string
          id: string
          style_id: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          added_by?: string | null
          collection_id: string
          id?: string
          style_id: string
        }
        Update: {
          added_at?: string
          added_by?: string | null
          collection_id?: string
          id?: string
          style_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "collection_items_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "collections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_items_style_id_fkey"
            columns: ["style_id"]
            isOneToOne: false
            referencedRelation: "creative_styles"
            referencedColumns: ["id"]
          },
        ]
      }
      collection_prompts: {
        Row: {
          collection_id: string
          created_at: string | null
          display_order: number | null
          edited_image_url: string | null
          id: string
          image_url: string | null
          metadata: Json | null
          prompt_text: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          collection_id: string
          created_at?: string | null
          display_order?: number | null
          edited_image_url?: string | null
          id?: string
          image_url?: string | null
          metadata?: Json | null
          prompt_text: string
          updated_at?: string | null
        }
        Update: {
          collection_id?: string
          created_at?: string | null
          display_order?: number | null
          edited_image_url?: string | null
          id?: string
          image_url?: string | null
          metadata?: Json | null
          prompt_text?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "collection_prompts_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "saved_collections"
            referencedColumns: ["id"]
          },
        ]
      }
      collection_templates: {
        Row: {
          base_prompt_structure: string
          category: string
          created_at: string | null
          description: string
          display_order: number | null
          id: string
          is_active: boolean | null
          name: string
          preview_image_url: string | null
          settings: Json | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          base_prompt_structure: string
          category: string
          created_at?: string | null
          description: string
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          name: string
          preview_image_url?: string | null
          settings?: Json | null
          updated_at?: string | null
        }
        Update: {
          base_prompt_structure?: string
          category?: string
          created_at?: string | null
          description?: string
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          name?: string
          preview_image_url?: string | null
          settings?: Json | null
          updated_at?: string | null
        }
        Relationships: []
      }
      collections: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          display_order: number
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      creative_style_usage: {
        Row: {
          created_at: string
          id: string
          style_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          style_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          style_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "creative_style_usage_style_id_fkey"
            columns: ["style_id"]
            isOneToOne: false
            referencedRelation: "creative_styles"
            referencedColumns: ["id"]
          },
        ]
      }
      creative_styles: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          example_images: Json | null
          id: string
          image_url: string
          is_approved: boolean
          is_featured: boolean
          name: string
          prompt: string
          tags: string[] | null
          updated_at: string
          usage_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          example_images?: Json | null
          id?: string
          image_url: string
          is_approved?: boolean
          is_featured?: boolean
          name: string
          prompt: string
          tags?: string[] | null
          updated_at?: string
          usage_count?: number
          user_id: string
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          example_images?: Json | null
          id?: string
          image_url?: string
          is_approved?: boolean
          is_featured?: boolean
          name?: string
          prompt?: string
          tags?: string[] | null
          updated_at?: string
          usage_count?: number
          user_id?: string
        }
        Relationships: []
      }
      credit_audit_log: {
        Row: {
          action: string
          admin_user_id: string | null
          amount: number
          balance_after: number | null
          balance_before: number | null
          created_at: string | null
          id: string
          ip_address: string | null
          metadata: Json | null
          reference_id: string | null
          source: string
          transaction_type: string | null
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_user_id?: string | null
          amount: number
          balance_after?: number | null
          balance_before?: number | null
          created_at?: string | null
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          reference_id?: string | null
          source: string
          transaction_type?: string | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          action?: string
          admin_user_id?: string | null
          amount?: number
          balance_after?: number | null
          balance_before?: number | null
          created_at?: string | null
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          reference_id?: string | null
          source?: string
          transaction_type?: string | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      credit_code_redemptions: {
        Row: {
          code_id: string
          credit_amount: number
          id: string
          redeemed_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code_id: string
          credit_amount: number
          id?: string
          redeemed_at?: string
          user_id: string
        }
        Update: {
          code_id?: string
          credit_amount?: number
          id?: string
          redeemed_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "credit_code_redemptions_code_id_fkey"
            columns: ["code_id"]
            isOneToOne: false
            referencedRelation: "credit_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      credit_codes: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          credit_amount: number
          current_uses: number
          expires_at: string | null
          id: string
          is_active: boolean
          max_uses: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          credit_amount: number
          current_uses?: number
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_uses?: number
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          credit_amount?: number
          current_uses?: number
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_uses?: number
          updated_at?: string
        }
        Relationships: []
      }
      credit_packages: {
        Row: {
          bonus_percentage: number
          created_at: string
          credits: number
          display_order: number
          id: string
          is_active: boolean
          is_popular: boolean
          name: string
          price_usd: number
          price_vnd: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bonus_percentage?: number
          created_at?: string
          credits: number
          display_order?: number
          id?: string
          is_active?: boolean
          is_popular?: boolean
          name: string
          price_usd: number
          price_vnd: number
          updated_at?: string
        }
        Update: {
          bonus_percentage?: number
          created_at?: string
          credits?: number
          display_order?: number
          id?: string
          is_active?: boolean
          is_popular?: boolean
          name?: string
          price_usd?: number
          price_vnd?: number
          updated_at?: string
        }
        Relationships: []
      }
      credit_transactions: {
        Row: {
          amount: number
          created_at: string
          description: string | null
          id: string
          reference_id: string | null
          transaction_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          description?: string | null
          id?: string
          reference_id?: string | null
          transaction_type: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          description?: string | null
          id?: string
          reference_id?: string | null
          transaction_type?: string
          user_id?: string
        }
        Relationships: []
      }
      custom_style_presets: {
        Row: {
          created_at: string
          description: string | null
          id: string
          image_url: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          image_url: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      daily_free_credits: {
        Row: {
          claim_date: string
          created_at: string
          credits_claimed: number
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claim_date?: string
          created_at?: string
          credits_claimed?: number
          id?: string
          user_id: string
        }
        Update: {
          claim_date?: string
          created_at?: string
          credits_claimed?: number
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      daily_login_bonus: {
        Row: {
          claim_date: string
          created_at: string
          credits_earned: number
          id: string
          streak_day: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claim_date?: string
          created_at?: string
          credits_earned?: number
          id?: string
          streak_day?: number
          user_id: string
        }
        Update: {
          claim_date?: string
          created_at?: string
          credits_earned?: number
          id?: string
          streak_day?: number
          user_id?: string
        }
        Relationships: []
      }
      daily_quests: {
        Row: {
          created_at: string
          description: string
          description_vi: string
          display_order: number
          icon: string
          id: string
          is_active: boolean
          is_weekly: boolean
          quest_type: string
          target_count: number
          title: string
          title_vi: string
          xp_reward: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          description_vi: string
          display_order?: number
          icon: string
          id?: string
          is_active?: boolean
          is_weekly?: boolean
          quest_type: string
          target_count?: number
          title: string
          title_vi: string
          xp_reward?: number
        }
        Update: {
          created_at?: string
          description?: string
          description_vi?: string
          display_order?: number
          icon?: string
          id?: string
          is_active?: boolean
          is_weekly?: boolean
          quest_type?: string
          target_count?: number
          title?: string
          title_vi?: string
          xp_reward?: number
        }
        Relationships: []
      }
      daily_usage: {
        Row: {
          created_at: string
          extra_quota: number | null
          id: string
          images_processed: number
          updated_at: string
          usage_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          extra_quota?: number | null
          id?: string
          images_processed?: number
          updated_at?: string
          usage_date?: string
          user_id: string
        }
        Update: {
          created_at?: string
          extra_quota?: number | null
          id?: string
          images_processed?: number
          updated_at?: string
          usage_date?: string
          user_id?: string
        }
        Relationships: []
      }
      dynamic_content_translations: {
        Row: {
          content_id: string
          content_type: string
          created_at: string
          field_name: string
          id: string
          language: string
          translated_value: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content_id: string
          content_type: string
          created_at?: string
          field_name: string
          id?: string
          language: string
          translated_value: string
          updated_at?: string
        }
        Update: {
          content_id?: string
          content_type?: string
          created_at?: string
          field_name?: string
          id?: string
          language?: string
          translated_value?: string
          updated_at?: string
        }
        Relationships: []
      }
      error_logs: {
        Row: {
          created_at: string | null
          error_message: string
          error_stack: string | null
          id: string
          is_resolved: boolean | null
          notes: string | null
          page_route: string | null
          page_url: string
          resolved_at: string | null
          resolved_by: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          error_message: string
          error_stack?: string | null
          id?: string
          is_resolved?: boolean | null
          notes?: string | null
          page_route?: string | null
          page_url: string
          resolved_at?: string | null
          resolved_by?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          error_message?: string
          error_stack?: string | null
          id?: string
          is_resolved?: boolean | null
          notes?: string | null
          page_route?: string | null
          page_url?: string
          resolved_at?: string | null
          resolved_by?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      favorite_styles: {
        Row: {
          base_image_url: string
          created_at: string
          id: string
          name: string
          style_intensity: number
          style_presets: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          base_image_url: string
          created_at?: string
          id?: string
          name: string
          style_intensity?: number
          style_presets?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          base_image_url?: string
          created_at?: string
          id?: string
          name?: string
          style_intensity?: number
          style_presets?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      feature_activity_logs: {
        Row: {
          action: string
          admin_notes: string | null
          created_at: string
          error_message: string | null
          error_suggestion: string | null
          error_type: string | null
          feature_name: string
          id: string
          metadata: Json | null
          prompt: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_notes?: string | null
          created_at?: string
          error_message?: string | null
          error_suggestion?: string | null
          error_type?: string | null
          feature_name: string
          id?: string
          metadata?: Json | null
          prompt?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          user_id?: string | null
        }
        Update: {
          action?: string
          admin_notes?: string | null
          created_at?: string
          error_message?: string | null
          error_suggestion?: string | null
          error_type?: string | null
          feature_name?: string
          id?: string
          metadata?: Json | null
          prompt?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          user_id?: string | null
        }
        Relationships: []
      }
      fraud_alerts: {
        Row: {
          alert_type: string
          created_at: string | null
          description: string
          id: string
          is_resolved: boolean | null
          metadata: Json | null
          resolved_at: string | null
          resolved_by: string | null
          severity: string
          user_ids: string[]
        }
        ComputedFields: never
        Insert: {
          alert_type: string
          created_at?: string | null
          description: string
          id?: string
          is_resolved?: boolean | null
          metadata?: Json | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          user_ids: string[]
        }
        Update: {
          alert_type?: string
          created_at?: string | null
          description?: string
          id?: string
          is_resolved?: boolean | null
          metadata?: Json | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          user_ids?: string[]
        }
        Relationships: []
      }
      generated_fun_maps: {
        Row: {
          analysis_data: Json | null
          created_at: string
          credits_used: number
          extra_notes: string | null
          id: string
          image_url: string
          location: string
          quality: string
          reference_image_url: string | null
          style: string
          theme: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          analysis_data?: Json | null
          created_at?: string
          credits_used?: number
          extra_notes?: string | null
          id?: string
          image_url: string
          location: string
          quality?: string
          reference_image_url?: string | null
          style: string
          theme?: string | null
          user_id: string
        }
        Update: {
          analysis_data?: Json | null
          created_at?: string
          credits_used?: number
          extra_notes?: string | null
          id?: string
          image_url?: string
          location?: string
          quality?: string
          reference_image_url?: string | null
          style?: string
          theme?: string | null
          user_id?: string
        }
        Relationships: []
      }
      navigation_settings: {
        Row: {
          created_at: string
          display_order: number
          icon: string
          id: string
          is_enabled: boolean
          label_en: string
          label_vi: string
          menu_key: string
          route: string
          target_countries: string[] | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number
          icon: string
          id?: string
          is_enabled?: boolean
          label_en: string
          label_vi: string
          menu_key: string
          route: string
          target_countries?: string[] | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          icon?: string
          id?: string
          is_enabled?: boolean
          label_en?: string
          label_vi?: string
          menu_key?: string
          route?: string
          target_countries?: string[] | null
          updated_at?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          is_read: boolean
          message: string
          reference_id: string | null
          reference_type: string | null
          title: string
          type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean
          message: string
          reference_id?: string | null
          reference_type?: string | null
          title: string
          type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string
          reference_id?: string | null
          reference_type?: string | null
          title?: string
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      payment_settings: {
        Row: {
          bank_details: Json | null
          id: string
          instructions: string | null
          is_enabled: boolean
          payment_method: string
          updated_at: string
          wallet_address: string | null
        }
        ComputedFields: never
        Insert: {
          bank_details?: Json | null
          id?: string
          instructions?: string | null
          is_enabled?: boolean
          payment_method: string
          updated_at?: string
          wallet_address?: string | null
        }
        Update: {
          bank_details?: Json | null
          id?: string
          instructions?: string | null
          is_enabled?: boolean
          payment_method?: string
          updated_at?: string
          wallet_address?: string | null
        }
        Relationships: []
      }
      payment_transactions: {
        Row: {
          admin_note: string | null
          amount: number
          bank_info: Json | null
          created_at: string
          credit_package_id: string | null
          credits_added: number | null
          currency: string
          expires_at: string | null
          id: string
          ip_address: string | null
          payment_method: string
          processed_at: string | null
          processing_lock_id: string | null
          quota_package_id: string | null
          status: string
          subscription_plan: string
          transaction_proof: string | null
          transaction_type: string | null
          updated_at: string
          user_agent: string | null
          user_id: string
          wallet_address: string | null
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          amount: number
          bank_info?: Json | null
          created_at?: string
          credit_package_id?: string | null
          credits_added?: number | null
          currency?: string
          expires_at?: string | null
          id?: string
          ip_address?: string | null
          payment_method: string
          processed_at?: string | null
          processing_lock_id?: string | null
          quota_package_id?: string | null
          status?: string
          subscription_plan: string
          transaction_proof?: string | null
          transaction_type?: string | null
          updated_at?: string
          user_agent?: string | null
          user_id: string
          wallet_address?: string | null
        }
        Update: {
          admin_note?: string | null
          amount?: number
          bank_info?: Json | null
          created_at?: string
          credit_package_id?: string | null
          credits_added?: number | null
          currency?: string
          expires_at?: string | null
          id?: string
          ip_address?: string | null
          payment_method?: string
          processed_at?: string | null
          processing_lock_id?: string | null
          quota_package_id?: string | null
          status?: string
          subscription_plan?: string
          transaction_proof?: string | null
          transaction_type?: string | null
          updated_at?: string
          user_agent?: string | null
          user_id?: string
          wallet_address?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_transactions_credit_package_id_fkey"
            columns: ["credit_package_id"]
            isOneToOne: false
            referencedRelation: "credit_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_transactions_quota_package_id_fkey"
            columns: ["quota_package_id"]
            isOneToOne: false
            referencedRelation: "quota_packages"
            referencedColumns: ["id"]
          },
        ]
      }
      pi_accounts: {
        Row: {
          id: string
          linked_at: string
          pi_uid: string
          pi_username: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          linked_at?: string
          pi_uid: string
          pi_username?: string | null
          user_id: string
        }
        Update: {
          id?: string
          linked_at?: string
          pi_uid?: string
          pi_username?: string | null
          user_id?: string
        }
        Relationships: []
      }
      pi_settings: {
        Row: {
          id: number
          network: string
          updated_at: string
          usd_per_pi: number
        }
        ComputedFields: never
        Insert: {
          id?: number
          network?: string
          updated_at?: string
          usd_per_pi?: number
        }
        Update: {
          id?: number
          network?: string
          updated_at?: string
          usd_per_pi?: number
        }
        Relationships: []
      }
      processed_images: {
        Row: {
          created_at: string
          id: string
          metadata: Json | null
          operation_type: string
          original_url: string
          processed_url: string | null
          status: string
          trend_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          metadata?: Json | null
          operation_type: string
          original_url: string
          processed_url?: string | null
          status?: string
          trend_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          metadata?: Json | null
          operation_type?: string
          original_url?: string
          processed_url?: string | null
          status?: string
          trend_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string | null
          id: string
          referral_code: string | null
          updated_at: string
          zalo_number: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          referral_code?: string | null
          updated_at?: string
          zalo_number?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          referral_code?: string | null
          updated_at?: string
          zalo_number?: string | null
        }
        Relationships: []
      }
      prompt_cache: {
        Row: {
          cached_prompt: string
          created_at: string | null
          expires_at: string | null
          hit_count: number | null
          id: string
          metadata: Json | null
          operation: string
          prompt_hash: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          cached_prompt: string
          created_at?: string | null
          expires_at?: string | null
          hit_count?: number | null
          id?: string
          metadata?: Json | null
          operation: string
          prompt_hash: string
          updated_at?: string | null
        }
        Update: {
          cached_prompt?: string
          created_at?: string | null
          expires_at?: string | null
          hit_count?: number | null
          id?: string
          metadata?: Json | null
          operation?: string
          prompt_hash?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      prompt_history: {
        Row: {
          category: string | null
          created_at: string
          enhanced_prompt: string | null
          id: string
          is_favorite: boolean | null
          original_prompt: string
          result_image_url: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          enhanced_prompt?: string | null
          id?: string
          is_favorite?: boolean | null
          original_prompt: string
          result_image_url?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string | null
          created_at?: string
          enhanced_prompt?: string | null
          id?: string
          is_favorite?: boolean | null
          original_prompt?: string
          result_image_url?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      quota_audit_log: {
        Row: {
          change_type: string
          changed_at: string
          changed_by: string
          id: string
          new_value: number | null
          old_value: number | null
          reason: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          change_type: string
          changed_at?: string
          changed_by: string
          id?: string
          new_value?: number | null
          old_value?: number | null
          reason?: string | null
          user_id: string
        }
        Update: {
          change_type?: string
          changed_at?: string
          changed_by?: string
          id?: string
          new_value?: number | null
          old_value?: number | null
          reason?: string | null
          user_id?: string
        }
        Relationships: []
      }
      quota_packages: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          is_active: boolean | null
          name: string
          price: number
          quota_amount: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          price: number
          quota_amount: number
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          price?: number
          quota_amount?: number
        }
        Relationships: []
      }
      referrals: {
        Row: {
          bonus_granted: boolean | null
          created_at: string | null
          id: string
          referral_bonus_granted: number | null
          referred_user_id: string
          referrer_id: string
          status: string
          topup_bonus_granted: number | null
        }
        ComputedFields: never
        Insert: {
          bonus_granted?: boolean | null
          created_at?: string | null
          id?: string
          referral_bonus_granted?: number | null
          referred_user_id: string
          referrer_id: string
          status?: string
          topup_bonus_granted?: number | null
        }
        Update: {
          bonus_granted?: boolean | null
          created_at?: string | null
          id?: string
          referral_bonus_granted?: number | null
          referred_user_id?: string
          referrer_id?: string
          status?: string
          topup_bonus_granted?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "referrals_referred_user_id_fkey"
            columns: ["referred_user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_collections: {
        Row: {
          base_prompt: string
          character_lock_enabled: boolean | null
          created_at: string | null
          description: string | null
          id: string
          is_public: boolean | null
          name: string
          reference_image_url: string | null
          share_token: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          base_prompt: string
          character_lock_enabled?: boolean | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_public?: boolean | null
          name: string
          reference_image_url?: string | null
          share_token?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          base_prompt?: string
          character_lock_enabled?: boolean | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_public?: boolean | null
          name?: string
          reference_image_url?: string | null
          share_token?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      saved_manga_characters: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          reference_image_url: string | null
          traits: Json | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          reference_image_url?: string | null
          traits?: Json | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          reference_image_url?: string | null
          traits?: Json | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      saved_manga_scripts: {
        Row: {
          art_style: string | null
          color_mode: string | null
          created_at: string
          description: string | null
          id: string
          name: string
          panels_data: Json | null
          story_prompt: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          art_style?: string | null
          color_mode?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name: string
          panels_data?: Json | null
          story_prompt?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          art_style?: string | null
          color_mode?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          panels_data?: Json | null
          story_prompt?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      system_settings: {
        Row: {
          id: string
          setting_key: string
          setting_value: NonNullable<Json>
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          setting_key: string
          setting_value: NonNullable<Json>
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          id?: string
          setting_key?: string
          setting_value?: NonNullable<Json>
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: []
      }
      translations: {
        Row: {
          category: string
          created_at: string
          id: string
          language: string
          translation_key: string
          translation_value: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          id?: string
          language: string
          translation_key: string
          translation_value: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          language?: string
          translation_key?: string
          translation_value?: string
          updated_at?: string
        }
        Relationships: []
      }
      trend_fetch_logs: {
        Row: {
          completed_at: string | null
          error_count: number | null
          errors: Json | null
          fetched_count: number | null
          id: string
          source: string
          started_at: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          error_count?: number | null
          errors?: Json | null
          fetched_count?: number | null
          id?: string
          source: string
          started_at?: string | null
          status?: string | null
        }
        Update: {
          completed_at?: string | null
          error_count?: number | null
          errors?: Json | null
          fetched_count?: number | null
          id?: string
          source?: string
          started_at?: string | null
          status?: string | null
        }
        Relationships: []
      }
      trend_templates: {
        Row: {
          base_prompt: string
          created_at: string
          created_by: string | null
          custom_prompts: Json | null
          description: string
          display_order: number | null
          fetched_at: string | null
          id: string
          is_active: boolean | null
          original_prompt: string | null
          preview_image_url: string | null
          source: string | null
          source_url: string | null
          status: string | null
          tag: string
          title: string
          updated_at: string
          usage_count: number
        }
        ComputedFields: never
        Insert: {
          base_prompt: string
          created_at?: string
          created_by?: string | null
          custom_prompts?: Json | null
          description: string
          display_order?: number | null
          fetched_at?: string | null
          id?: string
          is_active?: boolean | null
          original_prompt?: string | null
          preview_image_url?: string | null
          source?: string | null
          source_url?: string | null
          status?: string | null
          tag?: string
          title: string
          updated_at?: string
          usage_count?: number
        }
        Update: {
          base_prompt?: string
          created_at?: string
          created_by?: string | null
          custom_prompts?: Json | null
          description?: string
          display_order?: number | null
          fetched_at?: string | null
          id?: string
          is_active?: boolean | null
          original_prompt?: string | null
          preview_image_url?: string | null
          source?: string | null
          source_url?: string | null
          status?: string | null
          tag?: string
          title?: string
          updated_at?: string
          usage_count?: number
        }
        Relationships: []
      }
      user_api_keys: {
        Row: {
          api_key_encrypted: string
          created_at: string
          id: string
          is_active: boolean | null
          provider: string
          quota_limit: number | null
          quota_used: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          api_key_encrypted: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          provider: string
          quota_limit?: number | null
          quota_used?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          api_key_encrypted?: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          provider?: string
          quota_limit?: number | null
          quota_used?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_badges: {
        Row: {
          badge_id: string
          id: string
          is_featured: boolean | null
          notified: boolean
          unlocked_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          badge_id: string
          id?: string
          is_featured?: boolean | null
          notified?: boolean
          unlocked_at?: string
          user_id: string
        }
        Update: {
          badge_id?: string
          id?: string
          is_featured?: boolean | null
          notified?: boolean
          unlocked_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_badges_badge_id_fkey"
            columns: ["badge_id"]
            isOneToOne: false
            referencedRelation: "badges"
            referencedColumns: ["id"]
          },
        ]
      }
      user_credits: {
        Row: {
          created_at: string
          id: string
          total_credits: number
          updated_at: string
          used_credits: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          total_credits?: number
          updated_at?: string
          used_credits?: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          total_credits?: number
          updated_at?: string
          used_credits?: number
          user_id?: string
        }
        Relationships: []
      }
      user_feature_usage: {
        Row: {
          created_at: string
          feature_name: string
          id: string
          last_used_at: string
          usage_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          feature_name: string
          id?: string
          last_used_at?: string
          usage_count?: number
          user_id: string
        }
        Update: {
          created_at?: string
          feature_name?: string
          id?: string
          last_used_at?: string
          usage_count?: number
          user_id?: string
        }
        Relationships: []
      }
      user_quest_progress: {
        Row: {
          created_at: string
          current_progress: number
          id: string
          is_claimed: boolean
          is_completed: boolean
          quest_date: string
          quest_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_progress?: number
          id?: string
          is_claimed?: boolean
          is_completed?: boolean
          quest_date?: string
          quest_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_progress?: number
          id?: string
          is_claimed?: boolean
          is_completed?: boolean
          quest_date?: string
          quest_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_quest_progress_quest_id_fkey"
            columns: ["quest_id"]
            isOneToOne: false
            referencedRelation: "daily_quests"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_xp: {
        Row: {
          created_at: string
          current_level: number
          id: string
          last_activity_date: string | null
          last_week_reset: string | null
          streak_days: number
          total_xp: number
          updated_at: string
          user_id: string
          xp_earned_this_week: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_level?: number
          id?: string
          last_activity_date?: string | null
          last_week_reset?: string | null
          streak_days?: number
          total_xp?: number
          updated_at?: string
          user_id: string
          xp_earned_this_week?: number
        }
        Update: {
          created_at?: string
          current_level?: number
          id?: string
          last_activity_date?: string | null
          last_week_reset?: string | null
          streak_days?: number
          total_xp?: number
          updated_at?: string
          user_id?: string
          xp_earned_this_week?: number
        }
        Relationships: []
      }
      vietqr_transaction_logs: {
        Row: {
          check_type: string
          checked_by: string | null
          created_at: string
          error_message: string | null
          id: string
          matched_bank_transaction: Json | null
          status: string
          transaction_id: string | null
          vietqr_response: Json | null
        }
        ComputedFields: never
        Insert: {
          check_type: string
          checked_by?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          matched_bank_transaction?: Json | null
          status: string
          transaction_id?: string | null
          vietqr_response?: Json | null
        }
        Update: {
          check_type?: string
          checked_by?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          matched_bank_transaction?: Json | null
          status?: string
          transaction_id?: string | null
          vietqr_response?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "vietqr_transaction_logs_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "payment_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_leaderboard_history: {
        Row: {
          created_at: string
          id: string
          rank: number
          reward_credits: number
          reward_xp: number
          total_xp: number
          user_id: string
          week_end: string
          week_start: string
          xp_earned_this_week: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          rank: number
          reward_credits?: number
          reward_xp?: number
          total_xp: number
          user_id: string
          week_end: string
          week_start: string
          xp_earned_this_week?: number
        }
        Update: {
          created_at?: string
          id?: string
          rank?: number
          reward_credits?: number
          reward_xp?: number
          total_xp?: number
          user_id?: string
          week_end?: string
          week_start?: string
          xp_earned_this_week?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_credits: {
        Args: {
          _amount: number
          _description?: string
          _reference_id?: string
          _transaction_type: string
          _user_id: string
        }
        Returns: undefined
      }
      add_extra_quota: {
        Args: { _amount: number; _user_id: string }
        Returns: undefined
      }
      add_user_xp: {
        Args: { _source?: string; _user_id: string; _xp_amount: number }
        Returns: Json
      }
      check_and_unlock_badges: { Args: { _user_id: string }; Returns: Json }
      claim_daily_credits: { Args: { _user_id: string }; Returns: Json }
      claim_daily_login_bonus: { Args: { _user_id: string }; Returns: Json }
      clean_expired_prompt_cache: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      cleanup_old_processed_images: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      deduct_credit: {
        Args: { _amount: number; _reference_id?: string; _user_id: string }
        Returns: boolean
      }
      detect_abnormal_usage: {
        Args: Record<PropertyKey, never>
        Returns: {
          account_age_hours: number
          credits_used: number
          usage_rate: number
          user_id: string
        }[]
      }
      detect_duplicate_ip_signups: {
        Args: Record<PropertyKey, never>
        Returns: {
          first_seen: string
          ip_address: string
          last_seen: string
          user_count: number
          user_ids: string[]
        }[]
      }
      detect_rapid_purchases: {
        Args: Record<PropertyKey, never>
        Returns: {
          first_purchase: string
          last_purchase: string
          purchase_count: number
          total_amount: number
          user_id: string
        }[]
      }
      detect_suspicious_refunds: {
        Args: Record<PropertyKey, never>
        Returns: {
          first_refund: string
          last_refund: string
          refund_count: number
          total_refunded: number
          user_id: string
        }[]
      }
      generate_referral_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      generate_share_token: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_daily_usage: { Args: { _user_id: string }; Returns: number }
      get_public_payment_methods: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_streak_bonus: { Args: { streak_days: number }; Returns: number }
      get_suspicious_credit_users: {
        Args: Record<PropertyKey, never>
        Returns: {
          account_age_days: number
          available_credits: number
          code_credits: number
          email: string
          free_credits_received: number
          full_name: string
          has_payment: boolean
          paid_credits: number
          referral_credits: number
          total_credits: number
          used_credits: number
          user_id: string
        }[]
      }
      get_user_credit_balance: { Args: { _user_id: string }; Returns: number }
      get_user_emails: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          user_id: string
        }[]
      }
      get_weekly_leaderboard: {
        Args: { _limit?: number }
        Returns: {
          avatar_url: string
          badge_count: number
          current_level: number
          display_name: string
          rank: number
          total_xp: number
          user_id: string
          xp_earned_this_week: number
        }[]
      }
      get_xp_leaderboard: {
        Args: { _limit?: number }
        Returns: {
          avatar_url: string
          badge_count: number
          current_level: number
          display_name: string
          rank: number
          total_xp: number
          user_id: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_ad_impression: {
        Args: {
          _ad_unit_id: string
          _country?: string
          _device_type?: string
          _page_url?: string
          _user_id?: string
        }
        Returns: undefined
      }
      increment_daily_usage: { Args: { _user_id: string }; Returns: number }
      increment_trend_usage: { Args: { trend_id: string }; Returns: undefined }
      is_vietnamese_text: { Args: { text_input: string }; Returns: boolean }
      log_feature_activity: {
        Args: {
          _action: string
          _error_message?: string
          _error_suggestion?: string
          _error_type?: string
          _feature_name: string
          _metadata?: Json
          _prompt?: string
          _status?: string
          _user_id: string
        }
        Returns: string
      }
      notify_admins: {
        Args: {
          _message: string
          _reference_id?: string
          _reference_type?: string
          _title: string
          _type?: string
        }
        Returns: undefined
      }
      process_payment_transaction: {
        Args: { _credits_to_add: number; _transaction_id: string }
        Returns: Json
      }
      process_referral_bonus: {
        Args: { _referral_code: string; _referred_user_id: string }
        Returns: undefined
      }
      process_weekly_leaderboard_reset: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      redeem_credit_code: { Args: { p_code: string }; Returns: Json }
      run_fraud_detection: { Args: Record<PropertyKey, never>; Returns: Json }
      send_notification: {
        Args: {
          _message: string
          _reference_id?: string
          _reference_type?: string
          _title: string
          _type: string
          _user_id: string
        }
        Returns: string
      }
      track_creative_style_usage: {
        Args: { p_style_id: string; p_user_id: string }
        Returns: undefined
      }
      update_login_streak: { Args: { _user_id: string }; Returns: Json }
    }
    Enums: {
      ad_network:
        | "google_adsense"
        | "propeller_ads"
        | "adsterra"
        | "ezoic"
        | "mediavine"
        | "custom"
        | "coc_coc_ads"
        | "zmedia"
        | "admicro"
      ad_position:
        | "header"
        | "footer"
        | "sidebar_left"
        | "sidebar_right"
        | "in_content"
        | "between_results"
        | "popup"
        | "sticky_bottom"
      app_role: "admin" | "user"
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
      ad_network: [
        "google_adsense",
        "propeller_ads",
        "adsterra",
        "ezoic",
        "mediavine",
        "custom",
        "coc_coc_ads",
        "zmedia",
        "admicro",
      ],
      ad_position: [
        "header",
        "footer",
        "sidebar_left",
        "sidebar_right",
        "in_content",
        "between_results",
        "popup",
        "sticky_bottom",
      ],
      app_role: ["admin", "user"],
    },
  },
} as const
