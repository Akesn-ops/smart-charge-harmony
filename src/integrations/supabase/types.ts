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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      account_deletions: {
        Row: {
          deleted_on: string
          id: string
        }
        ComputedFields: never
        Insert: {
          deleted_on?: string
          id?: string
        }
        Update: {
          deleted_on?: string
          id?: string
        }
        Relationships: []
      }
      account_intents: {
        Row: {
          intent: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          intent: string
          updated_at?: string
          user_id: string
        }
        Update: {
          intent?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      admin_countries: {
        Row: {
          country: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          country: string
          created_at?: string
          user_id: string
        }
        Update: {
          country?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_countries_country_fkey"
            columns: ["country"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["code"]
          },
        ]
      }
      assistant_usage: {
        Row: {
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      charge_reports: {
        Row: {
          charger_id: string
          created_at: string
          driver_id: string
          power: string | null
          session_id: string
          worked: boolean
        }
        ComputedFields: never
        Insert: {
          charger_id: string
          created_at?: string
          driver_id: string
          power?: string | null
          session_id: string
          worked: boolean
        }
        Update: {
          charger_id?: string
          created_at?: string
          driver_id?: string
          power?: string | null
          session_id?: string
          worked?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "charge_reports_charger_id_fkey"
            columns: ["charger_id"]
            isOneToOne: false
            referencedRelation: "chargers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charge_reports_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "charging_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      charger_checks: {
        Row: {
          charger_id: string
          plate_photo_path: string
          power_photo_path: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          charger_id: string
          plate_photo_path: string
          power_photo_path?: string | null
          updated_at?: string
        }
        Update: {
          charger_id?: string
          plate_photo_path?: string
          power_photo_path?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "charger_checks_charger_id_fkey"
            columns: ["charger_id"]
            isOneToOne: true
            referencedRelation: "chargers"
            referencedColumns: ["id"]
          },
        ]
      }
      charger_closures: {
        Row: {
          charger_id: string
          closed_on: string
        }
        ComputedFields: never
        Insert: {
          charger_id: string
          closed_on: string
        }
        Update: {
          charger_id?: string
          closed_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "charger_closures_charger_id_fkey"
            columns: ["charger_id"]
            isOneToOne: false
            referencedRelation: "chargers"
            referencedColumns: ["id"]
          },
        ]
      }
      charger_details: {
        Row: {
          access_note: string
          charger_id: string
          photo_paths: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_note?: string
          charger_id: string
          photo_paths: string[]
          updated_at?: string
        }
        Update: {
          access_note?: string
          charger_id?: string
          photo_paths?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "charger_details_charger_id_fkey"
            columns: ["charger_id"]
            isOneToOne: true
            referencedRelation: "chargers"
            referencedColumns: ["id"]
          },
        ]
      }
      charger_hours: {
        Row: {
          charger_id: string
          closes: string
          id: string
          opens: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          charger_id: string
          closes: string
          id?: string
          opens: string
          weekday: number
        }
        Update: {
          charger_id?: string
          closes?: string
          id?: string
          opens?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "charger_hours_charger_id_fkey"
            columns: ["charger_id"]
            isOneToOne: false
            referencedRelation: "chargers"
            referencedColumns: ["id"]
          },
        ]
      }
      charger_payment_methods: {
        Row: {
          charger_id: string
          methods: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          charger_id: string
          methods?: string[]
          updated_at?: string
        }
        Update: {
          charger_id?: string
          methods?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "charger_payment_methods_charger_id_fkey"
            columns: ["charger_id"]
            isOneToOne: true
            referencedRelation: "chargers"
            referencedColumns: ["id"]
          },
        ]
      }
      charger_power_status: {
        Row: {
          changed_at: string
          charger_id: string
          reported_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          charger_id: string
          reported_at?: string
          status: string
        }
        Update: {
          changed_at?: string
          charger_id?: string
          reported_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "charger_power_status_charger_id_fkey"
            columns: ["charger_id"]
            isOneToOne: true
            referencedRelation: "chargers"
            referencedColumns: ["id"]
          },
        ]
      }
      chargers: {
        Row: {
          address: string
          approval_status: string
          city: string | null
          connector: Database["public"]["Enums"]["connector_type"]
          country: string
          created_at: string
          currency: string
          description: string | null
          host_id: string | null
          id: string
          is_available: boolean
          is_demo: boolean
          latitude: number
          longitude: number
          name: string
          needs_rereview_at: string | null
          photo_url: string | null
          power_kw: number
          price_per_kwh: number
          qr_code: string
          rating: number | null
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          total_sessions: number | null
          updated_at: string
          visibility: Database["public"]["Enums"]["charger_visibility"]
        }
        ComputedFields: never
        Insert: {
          address: string
          approval_status?: string
          city?: string | null
          connector: Database["public"]["Enums"]["connector_type"]
          country?: string
          created_at?: string
          currency?: string
          description?: string | null
          host_id?: string | null
          id?: string
          is_available?: boolean
          is_demo?: boolean
          latitude: number
          longitude: number
          name: string
          needs_rereview_at?: string | null
          photo_url?: string | null
          power_kw: number
          price_per_kwh: number
          qr_code?: string
          rating?: number | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          total_sessions?: number | null
          updated_at?: string
          visibility?: Database["public"]["Enums"]["charger_visibility"]
        }
        Update: {
          address?: string
          approval_status?: string
          city?: string | null
          connector?: Database["public"]["Enums"]["connector_type"]
          country?: string
          created_at?: string
          currency?: string
          description?: string | null
          host_id?: string | null
          id?: string
          is_available?: boolean
          is_demo?: boolean
          latitude?: number
          longitude?: number
          name?: string
          needs_rereview_at?: string | null
          photo_url?: string | null
          power_kw?: number
          price_per_kwh?: number
          qr_code?: string
          rating?: number | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          total_sessions?: number | null
          updated_at?: string
          visibility?: Database["public"]["Enums"]["charger_visibility"]
        }
        Relationships: []
      }
      charging_sessions: {
        Row: {
          charger_id: string
          created_at: string
          currency: string
          driver_id: string
          ended_at: string | null
          final_cost: number | null
          id: string
          kwh_delivered: number | null
          live_kwh: number
          live_percent: number
          metered_at: string | null
          metered_by: string | null
          metered_kwh: number | null
          payment_method: string | null
          reservation_id: string | null
          started_at: string
          status: string
          total_cost: number | null
        }
        ComputedFields: never
        Insert: {
          charger_id: string
          created_at?: string
          currency?: string
          driver_id: string
          ended_at?: string | null
          final_cost?: number | null
          id?: string
          kwh_delivered?: number | null
          live_kwh?: number
          live_percent?: number
          metered_at?: string | null
          metered_by?: string | null
          metered_kwh?: number | null
          payment_method?: string | null
          reservation_id?: string | null
          started_at?: string
          status?: string
          total_cost?: number | null
        }
        Update: {
          charger_id?: string
          created_at?: string
          currency?: string
          driver_id?: string
          ended_at?: string | null
          final_cost?: number | null
          id?: string
          kwh_delivered?: number | null
          live_kwh?: number
          live_percent?: number
          metered_at?: string | null
          metered_by?: string | null
          metered_kwh?: number | null
          payment_method?: string | null
          reservation_id?: string | null
          started_at?: string
          status?: string
          total_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "charging_sessions_charger_id_fkey"
            columns: ["charger_id"]
            isOneToOne: false
            referencedRelation: "chargers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charging_sessions_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      countries: {
        Row: {
          avg_price_per_kwh: number
          cities: NonNullable<Json>
          code: string
          currency: string
          default_language: string
          demo_hidden: boolean
          demo_hide_threshold: number
          is_open: boolean
          languages: string[]
          map_center: NonNullable<Json>
          map_zoom: number
          mapbox_country_filter: string
          names: NonNullable<Json>
          payment_methods: string[]
          platform_fee_rate: number
          search_bbox: NonNullable<Json>
          secondary_currency: Json | null
          secondary_rate_updated_at: string | null
          secondary_rate_updated_by: string | null
          support_email: string
          support_whatsapp: string
          time_zone: string
          wallet_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          avg_price_per_kwh?: number
          cities?: NonNullable<Json>
          code: string
          currency: string
          default_language: string
          demo_hidden?: boolean
          demo_hide_threshold?: number
          is_open?: boolean
          languages: string[]
          map_center: NonNullable<Json>
          map_zoom?: number
          mapbox_country_filter: string
          names: NonNullable<Json>
          payment_methods?: string[]
          platform_fee_rate?: number
          search_bbox: NonNullable<Json>
          secondary_currency?: Json | null
          secondary_rate_updated_at?: string | null
          secondary_rate_updated_by?: string | null
          support_email?: string
          support_whatsapp?: string
          time_zone?: string
          wallet_enabled?: boolean
        }
        Update: {
          avg_price_per_kwh?: number
          cities?: NonNullable<Json>
          code?: string
          currency?: string
          default_language?: string
          demo_hidden?: boolean
          demo_hide_threshold?: number
          is_open?: boolean
          languages?: string[]
          map_center?: NonNullable<Json>
          map_zoom?: number
          mapbox_country_filter?: string
          names?: NonNullable<Json>
          payment_methods?: string[]
          platform_fee_rate?: number
          search_bbox?: NonNullable<Json>
          secondary_currency?: Json | null
          secondary_rate_updated_at?: string | null
          secondary_rate_updated_by?: string | null
          support_email?: string
          support_whatsapp?: string
          time_zone?: string
          wallet_enabled?: boolean
        }
        Relationships: []
      }
      favorites: {
        Row: {
          charger_id: string
          created_at: string
          driver_id: string
        }
        ComputedFields: never
        Insert: {
          charger_id: string
          created_at?: string
          driver_id: string
        }
        Update: {
          charger_id?: string
          created_at?: string
          driver_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_charger_id_fkey"
            columns: ["charger_id"]
            isOneToOne: false
            referencedRelation: "chargers"
            referencedColumns: ["id"]
          },
        ]
      }
      host_leads: {
        Row: {
          admin_notes: string | null
          charger_details: string | null
          contacted_at: string | null
          country: string
          created_at: string
          email: string | null
          has_charger: boolean
          id: string
          language: string | null
          latitude: number | null
          longitude: number | null
          message: string | null
          name: string
          phone: string
          place_note: string | null
          ref_code: string | null
          status: string
          updated_at: string
          user_id: string | null
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          charger_details?: string | null
          contacted_at?: string | null
          country: string
          created_at?: string
          email?: string | null
          has_charger?: boolean
          id?: string
          language?: string | null
          latitude?: number | null
          longitude?: number | null
          message?: string | null
          name: string
          phone: string
          place_note?: string | null
          ref_code?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Update: {
          admin_notes?: string | null
          charger_details?: string | null
          contacted_at?: string | null
          country?: string
          created_at?: string
          email?: string | null
          has_charger?: boolean
          id?: string
          language?: string | null
          latitude?: number | null
          longitude?: number | null
          message?: string | null
          name?: string
          phone?: string
          place_note?: string | null
          ref_code?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Relationships: []
      }
      mp_oauth_states: {
        Row: {
          country: string
          created_at: string
          state: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          country: string
          created_at?: string
          state: string
          user_id: string
        }
        Update: {
          country?: string
          created_at?: string
          state?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mp_oauth_states_country_fkey"
            columns: ["country"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["code"]
          },
        ]
      }
      mp_payments: {
        Row: {
          amount: number
          charger_id: string | null
          country: string
          created_at: string
          created_by: string
          currency: string
          id: string
          live_mode: boolean
          marketplace_fee: number
          payment_id: string | null
          preference_id: string | null
          seller_id: string
          status: string
          status_detail: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          charger_id?: string | null
          country: string
          created_at?: string
          created_by: string
          currency: string
          id?: string
          live_mode?: boolean
          marketplace_fee?: number
          payment_id?: string | null
          preference_id?: string | null
          seller_id: string
          status?: string
          status_detail?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          charger_id?: string | null
          country?: string
          created_at?: string
          created_by?: string
          currency?: string
          id?: string
          live_mode?: boolean
          marketplace_fee?: number
          payment_id?: string | null
          preference_id?: string | null
          seller_id?: string
          status?: string
          status_detail?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mp_payments_charger_id_fkey"
            columns: ["charger_id"]
            isOneToOne: false
            referencedRelation: "chargers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mp_payments_country_fkey"
            columns: ["country"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["code"]
          },
        ]
      }
      mp_seller_accounts: {
        Row: {
          access_token: string
          country: string
          created_at: string
          expires_at: string | null
          live_mode: boolean
          mp_user_id: number
          public_key: string | null
          refresh_token: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token: string
          country: string
          created_at?: string
          expires_at?: string | null
          live_mode?: boolean
          mp_user_id: number
          public_key?: string | null
          refresh_token?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string
          country?: string
          created_at?: string
          expires_at?: string | null
          live_mode?: boolean
          mp_user_id?: number
          public_key?: string | null
          refresh_token?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mp_seller_accounts_country_fkey"
            columns: ["country"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["code"]
          },
        ]
      }
      notifications: {
        Row: {
          charger_id: string | null
          created_at: string
          id: string
          kind: string
          link: string
          parameters: NonNullable<Json>
          read_at: string | null
          reservation_id: string | null
          text_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          charger_id?: string | null
          created_at?: string
          id?: string
          kind: string
          link: string
          parameters?: NonNullable<Json>
          read_at?: string | null
          reservation_id?: string | null
          text_key: string
          user_id: string
        }
        Update: {
          charger_id?: string | null
          created_at?: string
          id?: string
          kind?: string
          link?: string
          parameters?: NonNullable<Json>
          read_at?: string | null
          reservation_id?: string | null
          text_key?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_charger_id_fkey"
            columns: ["charger_id"]
            isOneToOne: false
            referencedRelation: "chargers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          currency: string
          id: string
          provider: string
          session_id: string | null
          status: Database["public"]["Enums"]["payment_status"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          id?: string
          provider?: string
          session_id?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          provider?: string
          session_id?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "charging_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          country: string | null
          country_confirmed_at: string | null
          created_at: string
          full_name: string | null
          id: string
          preferred_language: string | null
          updated_at: string
          vehicle_battery_kwh: number | null
          vehicle_connector:
            | Database["public"]["Enums"]["connector_type"]
            | null
          vehicle_make: string | null
          vehicle_model: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          country?: string | null
          country_confirmed_at?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          preferred_language?: string | null
          updated_at?: string
          vehicle_battery_kwh?: number | null
          vehicle_connector?:
            | Database["public"]["Enums"]["connector_type"]
            | null
          vehicle_make?: string | null
          vehicle_model?: string | null
        }
        Update: {
          avatar_url?: string | null
          country?: string | null
          country_confirmed_at?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          preferred_language?: string | null
          updated_at?: string
          vehicle_battery_kwh?: number | null
          vehicle_connector?:
            | Database["public"]["Enums"]["connector_type"]
            | null
          vehicle_make?: string | null
          vehicle_model?: string | null
        }
        Relationships: []
      }
      referral_codes: {
        Row: {
          code: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      reservations: {
        Row: {
          cancelled_by: string | null
          charger_id: string
          created_at: string
          driver_id: string
          end_at: string
          estimated_cost: number | null
          estimated_kwh: number | null
          id: string
          qr_token: string
          start_at: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancelled_by?: string | null
          charger_id: string
          created_at?: string
          driver_id: string
          end_at: string
          estimated_cost?: number | null
          estimated_kwh?: number | null
          id?: string
          qr_token?: string
          start_at: string
          status?: string
          updated_at?: string
        }
        Update: {
          cancelled_by?: string | null
          charger_id?: string
          created_at?: string
          driver_id?: string
          end_at?: string
          estimated_cost?: number | null
          estimated_kwh?: number | null
          id?: string
          qr_token?: string
          start_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reservations_charger_id_fkey"
            columns: ["charger_id"]
            isOneToOne: false
            referencedRelation: "chargers"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          author_id: string | null
          author_role: string | null
          charger_id: string
          comment: string | null
          created_at: string
          driver_id: string | null
          id: string
          rating: number
          session_id: string | null
          target_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          author_role?: string | null
          charger_id: string
          comment?: string | null
          created_at?: string
          driver_id?: string | null
          id?: string
          rating: number
          session_id?: string | null
          target_user_id?: string | null
        }
        Update: {
          author_id?: string | null
          author_role?: string | null
          charger_id?: string
          comment?: string | null
          created_at?: string
          driver_id?: string | null
          id?: string
          rating?: number
          session_id?: string | null
          target_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reviews_charger_id_fkey"
            columns: ["charger_id"]
            isOneToOne: false
            referencedRelation: "chargers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "charging_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      signup_attribution: {
        Row: {
          created_at: string
          first_seen_at: string | null
          landing_path: string | null
          ref_code: string | null
          user_id: string
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          first_seen_at?: string | null
          landing_path?: string | null
          ref_code?: string | null
          user_id: string
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Update: {
          created_at?: string
          first_seen_at?: string | null
          landing_path?: string | null
          ref_code?: string | null
          user_id?: string
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Relationships: []
      }
      support_replies: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          is_admin: boolean
          request_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          is_admin?: boolean
          request_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          is_admin?: boolean
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_replies_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "support_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      support_requests: {
        Row: {
          category: string
          charger_id: string | null
          contact_email: string | null
          country: string | null
          created_at: string
          id: string
          message: string
          session_id: string | null
          solution_line: string | null
          status: string
          updated_at: string
          user_id: string | null
          via_assistant: boolean
        }
        ComputedFields: never
        Insert: {
          category: string
          charger_id?: string | null
          contact_email?: string | null
          country?: string | null
          created_at?: string
          id?: string
          message: string
          session_id?: string | null
          solution_line?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
          via_assistant?: boolean
        }
        Update: {
          category?: string
          charger_id?: string | null
          contact_email?: string | null
          country?: string | null
          created_at?: string
          id?: string
          message?: string
          session_id?: string | null
          solution_line?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
          via_assistant?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "support_requests_charger_id_fkey"
            columns: ["charger_id"]
            isOneToOne: false
            referencedRelation: "chargers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_requests_country_fkey"
            columns: ["country"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "support_requests_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "charging_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      top_up_requests: {
        Row: {
          amount: number
          created_at: string
          currency: string
          id: string
          notes: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          id?: string
          notes?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          notes?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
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
      wallet_interest: {
        Row: {
          country: string | null
          created_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          country?: string | null
          created_at?: string
          role: string
          user_id: string
        }
        Update: {
          country?: string | null
          created_at?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      wallet_transactions: {
        Row: {
          amount: number
          created_at: string
          currency: string
          description: string | null
          id: string
          kind: string
          session_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          kind?: string
          session_id?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          kind?: string
          session_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_transactions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "charging_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      wallets: {
        Row: {
          balance: number
          currency: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          currency?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          currency?: string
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
      admin_for_country: {
        Args: { _country: string; _user: string }
        Returns: boolean
      }
      charger_open_between: {
        Args: { p_charger: string; p_end: string; p_start: string }
        Returns: boolean
      }
      country_catalog: {
        Args: Record<PropertyKey, never>
        Returns: {
          avg_price_per_kwh: number
          cities: NonNullable<Json>
          code: string
          currency: string
          default_language: string
          demo_hidden: boolean
          demo_hide_threshold: number
          is_open: boolean
          languages: string[]
          map_center: NonNullable<Json>
          map_zoom: number
          mapbox_country_filter: string
          names: NonNullable<Json>
          payment_methods: string[]
          platform_fee_rate: number
          search_bbox: NonNullable<Json>
          secondary_currency: Json | null
          secondary_rate_updated_at: string | null
          secondary_rate_updated_by: string | null
          support_email: string
          support_whatsapp: string
          time_zone: string
          wallet_enabled: boolean
        }[]
        SetofOptions: {
          from: "*"
          to: "countries"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin_for_country: { Args: { _country: string }; Returns: boolean }
      last_worked_charges: {
        Args: Record<PropertyKey, never>
        Returns: {
          charger_id: string
          last_worked_at: string
        }[]
      }
      my_admin_scope: { Args: Record<PropertyKey, never>; Returns: Json }
      notification_safe_reason: { Args: { _text: string }; Returns: string }
      record_charge_report: {
        Args: {
          _driver_id: string
          _power: string
          _session_id: string
          _worked: boolean
        }
        Returns: boolean
      }
      report_charger_power: {
        Args: { _charger_id: string; _host_id: string; _status: string }
        Returns: undefined
      }
      seed_demo_chargers: { Args: Record<PropertyKey, never>; Returns: number }
      settle_session: {
        Args: { _fee_rate: number; _host_id: string; _session_id: string }
        Returns: Json
      }
      settle_session_method: {
        Args: { _actor_id: string; _method: string; _session_id: string }
        Returns: Json
      }
    }
    Enums: {
      app_role: "driver" | "host" | "admin"
      charger_visibility: "public" | "community" | "private"
      connector_type: "type2" | "ccs" | "chademo" | "nacs" | "tesla" | "schuko"
      payment_status: "pending" | "succeeded" | "failed" | "refunded"
      reservation_status:
        | "pending"
        | "confirmed"
        | "in_progress"
        | "completed"
        | "cancelled"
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
      app_role: ["driver", "host", "admin"],
      charger_visibility: ["public", "community", "private"],
      connector_type: ["type2", "ccs", "chademo", "nacs", "tesla", "schuko"],
      payment_status: ["pending", "succeeded", "failed", "refunded"],
      reservation_status: [
        "pending",
        "confirmed",
        "in_progress",
        "completed",
        "cancelled",
      ],
    },
  },
} as const
