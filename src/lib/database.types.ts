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
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      account_credentials: {
        Row: {
          ciphertext: string
          iv: string
          key_version: number
          profile_id: string
          set_at: string
          set_by: string | null
          source: Database["public"]["Enums"]["credential_source"]
        }
        ComputedFields: never
        Insert: {
          ciphertext: string
          iv: string
          key_version?: number
          profile_id: string
          set_at?: string
          set_by?: string | null
          source: Database["public"]["Enums"]["credential_source"]
        }
        Update: {
          ciphertext?: string
          iv?: string
          key_version?: number
          profile_id?: string
          set_at?: string
          set_by?: string | null
          source?: Database["public"]["Enums"]["credential_source"]
        }
        Relationships: [
          {
            foreignKeyName: "account_credentials_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "account_credentials_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "account_credentials_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "account_credentials_set_by_fkey"
            columns: ["set_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "account_credentials_set_by_fkey"
            columns: ["set_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "account_credentials_set_by_fkey"
            columns: ["set_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      admin_capabilities: {
        Row: {
          capability: Database["public"]["Enums"]["admin_capability"]
          enabled: boolean
          profile_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          capability: Database["public"]["Enums"]["admin_capability"]
          enabled: boolean
          profile_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          capability?: Database["public"]["Enums"]["admin_capability"]
          enabled?: boolean
          profile_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_capabilities_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_capabilities_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "admin_capabilities_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "admin_capabilities_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_capabilities_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "admin_capabilities_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      agenda_employee_colors: {
        Row: {
          border_color: number | null
          employee_id: string
          fill_color: number | null
          fixed_line: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          border_color?: number | null
          employee_id: string
          fill_color?: number | null
          fixed_line?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          border_color?: number | null
          employee_id?: string
          fill_color?: number | null
          fixed_line?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agenda_employee_colors_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: true
            referencedRelation: "employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "agenda_employee_colors_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: true
            referencedRelation: "v_employee_ratings"
            referencedColumns: ["employee_id"]
          },
          {
            foreignKeyName: "agenda_employee_colors_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: true
            referencedRelation: "v_employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "agenda_employee_colors_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agenda_employee_colors_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "agenda_employee_colors_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      agenda_item_shares: {
        Row: {
          item_id: string
          profile_id: string
          shared_at: string
          shared_by: string
        }
        ComputedFields: never
        Insert: {
          item_id: string
          profile_id: string
          shared_at?: string
          shared_by: string
        }
        Update: {
          item_id?: string
          profile_id?: string
          shared_at?: string
          shared_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "agenda_item_shares_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "agenda_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agenda_item_shares_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "v_agenda_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agenda_item_shares_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agenda_item_shares_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "agenda_item_shares_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "agenda_item_shares_shared_by_fkey"
            columns: ["shared_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agenda_item_shares_shared_by_fkey"
            columns: ["shared_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "agenda_item_shares_shared_by_fkey"
            columns: ["shared_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      agenda_items: {
        Row: {
          address: string | null
          body: string | null
          border_color: number | null
          budget: number | null
          client_id: string | null
          client_name: string | null
          client_person: string | null
          copied_from: string | null
          created_at: string
          created_by: string | null
          day: string | null
          days_hours: string | null
          fill_before_resolved: number | null
          fill_color: number | null
          id: string
          kind: string
          month: string
          observation: string | null
          owner_id: string
          people: string | null
          place: string | null
          place_name: string | null
          position: number
          remind_from: string | null
          remind_to: string | null
          resolved: boolean
          resolved_at: string | null
          series_id: string | null
          slot: number | null
          status: string
          time_from: string | null
          time_text: string | null
          time_to: string | null
          updated_at: string
          updated_by: string | null
          work_type: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          body?: string | null
          border_color?: number | null
          budget?: number | null
          client_id?: string | null
          client_name?: string | null
          client_person?: string | null
          copied_from?: string | null
          created_at?: string
          created_by?: string | null
          day?: string | null
          days_hours?: string | null
          fill_before_resolved?: number | null
          fill_color?: number | null
          id?: string
          kind: string
          month: string
          observation?: string | null
          owner_id: string
          people?: string | null
          place?: string | null
          place_name?: string | null
          position?: number
          remind_from?: string | null
          remind_to?: string | null
          resolved?: boolean
          resolved_at?: string | null
          series_id?: string | null
          slot?: number | null
          status?: string
          time_from?: string | null
          time_text?: string | null
          time_to?: string | null
          updated_at?: string
          updated_by?: string | null
          work_type?: string | null
        }
        Update: {
          address?: string | null
          body?: string | null
          border_color?: number | null
          budget?: number | null
          client_id?: string | null
          client_name?: string | null
          client_person?: string | null
          copied_from?: string | null
          created_at?: string
          created_by?: string | null
          day?: string | null
          days_hours?: string | null
          fill_before_resolved?: number | null
          fill_color?: number | null
          id?: string
          kind?: string
          month?: string
          observation?: string | null
          owner_id?: string
          people?: string | null
          place?: string | null
          place_name?: string | null
          position?: number
          remind_from?: string | null
          remind_to?: string | null
          resolved?: boolean
          resolved_at?: string | null
          series_id?: string | null
          slot?: number | null
          status?: string
          time_from?: string | null
          time_text?: string | null
          time_to?: string | null
          updated_at?: string
          updated_by?: string | null
          work_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agenda_items_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agenda_items_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agenda_items_copied_from_fkey"
            columns: ["copied_from"]
            isOneToOne: false
            referencedRelation: "agenda_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agenda_items_copied_from_fkey"
            columns: ["copied_from"]
            isOneToOne: false
            referencedRelation: "v_agenda_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agenda_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agenda_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "agenda_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "agenda_items_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agenda_items_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "agenda_items_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "agenda_items_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "agenda_series"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agenda_items_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agenda_items_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "agenda_items_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      agenda_series: {
        Row: {
          border_color: number | null
          created_at: string
          created_by: string | null
          custom_dates: string[] | null
          ends_on: string | null
          fill_color: number | null
          generated_until: string
          id: string
          include_holidays: boolean
          mode: string
          owner_id: string
          share_with: string[]
          starts_on: string
          template: NonNullable<Json>
          updated_at: string
          updated_by: string | null
          weekdays: number[] | null
          weeks_of_month: number[] | null
        }
        ComputedFields: never
        Insert: {
          border_color?: number | null
          created_at?: string
          created_by?: string | null
          custom_dates?: string[] | null
          ends_on?: string | null
          fill_color?: number | null
          generated_until: string
          id?: string
          include_holidays?: boolean
          mode: string
          owner_id: string
          share_with?: string[]
          starts_on: string
          template: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
          weekdays?: number[] | null
          weeks_of_month?: number[] | null
        }
        Update: {
          border_color?: number | null
          created_at?: string
          created_by?: string | null
          custom_dates?: string[] | null
          ends_on?: string | null
          fill_color?: number | null
          generated_until?: string
          id?: string
          include_holidays?: boolean
          mode?: string
          owner_id?: string
          share_with?: string[]
          starts_on?: string
          template?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
          weekdays?: number[] | null
          weeks_of_month?: number[] | null
        }
        Relationships: [
          {
            foreignKeyName: "agenda_series_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agenda_series_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "agenda_series_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "agenda_series_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agenda_series_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "agenda_series_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "agenda_series_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agenda_series_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "agenda_series_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      agenda_staff_lines: {
        Row: {
          body: string
          created_at: string
          created_by: string | null
          day: string
          employee_id: string
          id: string
          position: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          created_by?: string | null
          day: string
          employee_id: string
          id?: string
          position?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string | null
          day?: string
          employee_id?: string
          id?: string
          position?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agenda_staff_lines_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agenda_staff_lines_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "agenda_staff_lines_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "agenda_staff_lines_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "agenda_staff_lines_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "v_employee_ratings"
            referencedColumns: ["employee_id"]
          },
          {
            foreignKeyName: "agenda_staff_lines_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "v_employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "agenda_staff_lines_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agenda_staff_lines_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "agenda_staff_lines_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      announcement_images: {
        Row: {
          announcement_id: string
          created_at: string
          created_by: string | null
          height: number
          id: string
          position: number
          size_bytes: number
          storage_path: string
          thumb_path: string | null
          width: number
        }
        ComputedFields: never
        Insert: {
          announcement_id: string
          created_at?: string
          created_by?: string | null
          height: number
          id?: string
          position: number
          size_bytes: number
          storage_path: string
          thumb_path?: string | null
          width: number
        }
        Update: {
          announcement_id?: string
          created_at?: string
          created_by?: string | null
          height?: number
          id?: string
          position?: number
          size_bytes?: number
          storage_path?: string
          thumb_path?: string | null
          width?: number
        }
        Relationships: [
          {
            foreignKeyName: "announcement_images_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcement_images_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["announcement_id"]
          },
          {
            foreignKeyName: "announcement_images_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "v_announcements_admin"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcement_images_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "v_my_announcements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcement_images_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcement_images_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "announcement_images_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      announcement_reads: {
        Row: {
          announcement_id: string
          profile_id: string
          read_at: string
        }
        ComputedFields: never
        Insert: {
          announcement_id: string
          profile_id: string
          read_at?: string
        }
        Update: {
          announcement_id?: string
          profile_id?: string
          read_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_reads_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcement_reads_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["announcement_id"]
          },
          {
            foreignKeyName: "announcement_reads_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "v_announcements_admin"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcement_reads_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "v_my_announcements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcement_reads_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcement_reads_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "announcement_reads_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      announcement_recipients: {
        Row: {
          announcement_id: string
          created_at: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          announcement_id: string
          created_at?: string
          profile_id: string
        }
        Update: {
          announcement_id?: string
          created_at?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_recipients_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcement_recipients_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["announcement_id"]
          },
          {
            foreignKeyName: "announcement_recipients_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "v_announcements_admin"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcement_recipients_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "v_my_announcements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcement_recipients_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcement_recipients_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "announcement_recipients_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      announcements: {
        Row: {
          archived_at: string | null
          archived_by: string | null
          audience: Database["public"]["Enums"]["announcement_audience"]
          body: string
          content_updated_at: string
          created_at: string
          created_by: string | null
          id: string
          title: string
          updated_at: string | null
          updated_by: string | null
          video_id: string | null
          visible_until: string | null
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          archived_by?: string | null
          audience: Database["public"]["Enums"]["announcement_audience"]
          body: string
          content_updated_at?: string
          created_at?: string
          created_by?: string | null
          id?: string
          title: string
          updated_at?: string | null
          updated_by?: string | null
          video_id?: string | null
          visible_until?: string | null
        }
        Update: {
          archived_at?: string | null
          archived_by?: string | null
          audience?: Database["public"]["Enums"]["announcement_audience"]
          body?: string
          content_updated_at?: string
          created_at?: string
          created_by?: string | null
          id?: string
          title?: string
          updated_at?: string | null
          updated_by?: string | null
          video_id?: string | null
          visible_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "announcements_archived_by_fkey"
            columns: ["archived_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_archived_by_fkey"
            columns: ["archived_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "announcements_archived_by_fkey"
            columns: ["archived_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "announcements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "announcements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "announcements_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "announcements_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      assignments: {
        Row: {
          created_at: string
          created_by: string | null
          employee_id: string
          end_time: string | null
          from_fixed: boolean
          id: string
          notes: string | null
          released_at: string | null
          released_by: string | null
          removed_at: string | null
          removed_by: string | null
          removed_reason: string | null
          shift_date: string
          shift_id: string
          start_time: string | null
          status: Database["public"]["Enums"]["assignment_status"]
          updated_at: string | null
          updated_by: string | null
          window: unknown
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          employee_id: string
          end_time?: string | null
          from_fixed?: boolean
          id?: string
          notes?: string | null
          released_at?: string | null
          released_by?: string | null
          removed_at?: string | null
          removed_by?: string | null
          removed_reason?: string | null
          shift_date: string
          shift_id: string
          start_time?: string | null
          status?: Database["public"]["Enums"]["assignment_status"]
          updated_at?: string | null
          updated_by?: string | null
          window: unknown
        }
        Update: {
          created_at?: string
          created_by?: string | null
          employee_id?: string
          end_time?: string | null
          from_fixed?: boolean
          id?: string
          notes?: string | null
          released_at?: string | null
          released_by?: string | null
          removed_at?: string | null
          removed_by?: string | null
          removed_reason?: string | null
          shift_date?: string
          shift_id?: string
          start_time?: string | null
          status?: Database["public"]["Enums"]["assignment_status"]
          updated_at?: string | null
          updated_by?: string | null
          window?: unknown
        }
        Relationships: [
          {
            foreignKeyName: "assignments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "assignments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "assignments_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "assignments_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "v_employee_ratings"
            referencedColumns: ["employee_id"]
          },
          {
            foreignKeyName: "assignments_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "v_employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "assignments_released_by_fkey"
            columns: ["released_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_released_by_fkey"
            columns: ["released_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "assignments_released_by_fkey"
            columns: ["released_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "assignments_removed_by_fkey"
            columns: ["removed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_removed_by_fkey"
            columns: ["removed_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "assignments_removed_by_fkey"
            columns: ["removed_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "assignments_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "v_shifts_board"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "assignments_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      attendance_corrections: {
        Row: {
          attendance_record_id: string
          corrected_by: string
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["attendance_correction_kind"]
          new_recorded_at: string | null
          old_recorded_at: string | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          attendance_record_id: string
          corrected_by: string
          created_at?: string
          id?: string
          kind: Database["public"]["Enums"]["attendance_correction_kind"]
          new_recorded_at?: string | null
          old_recorded_at?: string | null
          reason: string
        }
        Update: {
          attendance_record_id?: string
          corrected_by?: string
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["attendance_correction_kind"]
          new_recorded_at?: string | null
          old_recorded_at?: string | null
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_corrections_attendance_record_id_fkey"
            columns: ["attendance_record_id"]
            isOneToOne: false
            referencedRelation: "attendance_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_corrections_attendance_record_id_fkey"
            columns: ["attendance_record_id"]
            isOneToOne: false
            referencedRelation: "v_assignments_board"
            referencedColumns: ["check_in_record_id"]
          },
          {
            foreignKeyName: "attendance_corrections_attendance_record_id_fkey"
            columns: ["attendance_record_id"]
            isOneToOne: false
            referencedRelation: "v_assignments_board"
            referencedColumns: ["check_out_record_id"]
          },
          {
            foreignKeyName: "attendance_corrections_corrected_by_fkey"
            columns: ["corrected_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_corrections_corrected_by_fkey"
            columns: ["corrected_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "attendance_corrections_corrected_by_fkey"
            columns: ["corrected_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      attendance_notices: {
        Row: {
          assignment_id: string
          created_at: string
          estimated_arrival_at: string | null
          has_certificate: boolean | null
          id: string
          kind: Database["public"]["Enums"]["notice_kind"]
          minutes_late: number | null
          reason_code: Database["public"]["Enums"]["absence_reason"] | null
          reason_text: string | null
          reported_by: string | null
          source: Database["public"]["Enums"]["attendance_source"]
          updated_at: string | null
          updated_by: string | null
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          created_at?: string
          estimated_arrival_at?: string | null
          has_certificate?: boolean | null
          id?: string
          kind: Database["public"]["Enums"]["notice_kind"]
          minutes_late?: number | null
          reason_code?: Database["public"]["Enums"]["absence_reason"] | null
          reason_text?: string | null
          reported_by?: string | null
          source: Database["public"]["Enums"]["attendance_source"]
          updated_at?: string | null
          updated_by?: string | null
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          assignment_id?: string
          created_at?: string
          estimated_arrival_at?: string | null
          has_certificate?: boolean | null
          id?: string
          kind?: Database["public"]["Enums"]["notice_kind"]
          minutes_late?: number | null
          reason_code?: Database["public"]["Enums"]["absence_reason"] | null
          reason_text?: string | null
          reported_by?: string | null
          source?: Database["public"]["Enums"]["attendance_source"]
          updated_at?: string | null
          updated_by?: string | null
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "attendance_notices_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_notices_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "v_assignments_board"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_notices_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "v_my_history"
            referencedColumns: ["assignment_id"]
          },
          {
            foreignKeyName: "attendance_notices_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_notices_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "attendance_notices_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "attendance_notices_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_notices_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "attendance_notices_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "attendance_notices_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_notices_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "attendance_notices_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      attendance_records: {
        Row: {
          accuracy_m: number | null
          assignment_id: string
          auto_closed: boolean
          created_at: string
          geo_override_at: string | null
          geo_override_by: string | null
          geo_override_reason: string | null
          geo_status: Database["public"]["Enums"]["geo_status"]
          geo_unvalidated_reason:
            | Database["public"]["Enums"]["geo_unvalidated_reason"]
            | null
          geofence_radius_m: number | null
          id: string
          kind: Database["public"]["Enums"]["attendance_kind"]
          latitude: number | null
          longitude: number | null
          outside_reason: string | null
          reason: string | null
          recorded_at: string
          recorded_by: string | null
          site_distance_m: number | null
          source: Database["public"]["Enums"]["attendance_source"]
          time_corrected_at: string | null
        }
        ComputedFields: never
        Insert: {
          accuracy_m?: number | null
          assignment_id: string
          auto_closed?: boolean
          created_at?: string
          geo_override_at?: string | null
          geo_override_by?: string | null
          geo_override_reason?: string | null
          geo_status?: Database["public"]["Enums"]["geo_status"]
          geo_unvalidated_reason?:
            | Database["public"]["Enums"]["geo_unvalidated_reason"]
            | null
          geofence_radius_m?: number | null
          id?: string
          kind: Database["public"]["Enums"]["attendance_kind"]
          latitude?: number | null
          longitude?: number | null
          outside_reason?: string | null
          reason?: string | null
          recorded_at: string
          recorded_by?: string | null
          site_distance_m?: number | null
          source: Database["public"]["Enums"]["attendance_source"]
          time_corrected_at?: string | null
        }
        Update: {
          accuracy_m?: number | null
          assignment_id?: string
          auto_closed?: boolean
          created_at?: string
          geo_override_at?: string | null
          geo_override_by?: string | null
          geo_override_reason?: string | null
          geo_status?: Database["public"]["Enums"]["geo_status"]
          geo_unvalidated_reason?:
            | Database["public"]["Enums"]["geo_unvalidated_reason"]
            | null
          geofence_radius_m?: number | null
          id?: string
          kind?: Database["public"]["Enums"]["attendance_kind"]
          latitude?: number | null
          longitude?: number | null
          outside_reason?: string | null
          reason?: string | null
          recorded_at?: string
          recorded_by?: string | null
          site_distance_m?: number | null
          source?: Database["public"]["Enums"]["attendance_source"]
          time_corrected_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "attendance_records_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "v_assignments_board"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "v_my_history"
            referencedColumns: ["assignment_id"]
          },
          {
            foreignKeyName: "attendance_records_geo_override_by_fkey"
            columns: ["geo_override_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_geo_override_by_fkey"
            columns: ["geo_override_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "attendance_records_geo_override_by_fkey"
            columns: ["geo_override_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "attendance_records_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "attendance_records_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      attention_dismissals: {
        Row: {
          assignment_id: string | null
          dismissed_at: string
          dismissed_by: string
          id: string
          kind: string
          shift_id: string
        }
        ComputedFields: never
        Insert: {
          assignment_id?: string | null
          dismissed_at?: string
          dismissed_by: string
          id?: string
          kind: string
          shift_id: string
        }
        Update: {
          assignment_id?: string | null
          dismissed_at?: string
          dismissed_by?: string
          id?: string
          kind?: string
          shift_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attention_dismissals_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attention_dismissals_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "v_assignments_board"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attention_dismissals_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "v_my_history"
            referencedColumns: ["assignment_id"]
          },
          {
            foreignKeyName: "attention_dismissals_dismissed_by_fkey"
            columns: ["dismissed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attention_dismissals_dismissed_by_fkey"
            columns: ["dismissed_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "attention_dismissals_dismissed_by_fkey"
            columns: ["dismissed_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "attention_dismissals_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attention_dismissals_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "v_shifts_board"
            referencedColumns: ["id"]
          },
        ]
      }
      checklist_template_items: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          id: string
          is_required: boolean
          position: number
          template_id: string
          title: string
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_required?: boolean
          position: number
          template_id: string
          title: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_required?: boolean
          position?: number
          template_id?: string
          title?: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "checklist_template_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_template_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "checklist_template_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "checklist_template_items_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "checklist_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_template_items_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_template_items_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "checklist_template_items_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      checklist_templates: {
        Row: {
          client_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          is_active: boolean
          name: string
          site_id: string | null
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          is_active?: boolean
          name: string
          site_id?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          client_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          is_active?: boolean
          name?: string
          site_id?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "checklist_templates_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_templates_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "checklist_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "checklist_templates_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id", "client_id"]
          },
          {
            foreignKeyName: "checklist_templates_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "v_site_contacts"
            referencedColumns: ["site_id", "client_id"]
          },
          {
            foreignKeyName: "checklist_templates_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "v_sites_day_status"
            referencedColumns: ["site_id", "client_id"]
          },
          {
            foreignKeyName: "checklist_templates_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_templates_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "checklist_templates_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      client_bank_details: {
        Row: {
          alias: string | null
          bank_name: string | null
          cbu: string | null
          client_id: string
          created_at: string
          created_by: string | null
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          alias?: string | null
          bank_name?: string | null
          cbu?: string | null
          client_id: string
          created_at?: string
          created_by?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          alias?: string | null
          bank_name?: string | null
          cbu?: string | null
          client_id?: string
          created_at?: string
          created_by?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_bank_details_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: true
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_bank_details_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: true
            referencedRelation: "v_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_bank_details_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_bank_details_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "client_bank_details_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "client_bank_details_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_bank_details_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "client_bank_details_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      client_categories: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          name: string
          sort_order: number
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          name: string
          sort_order?: number
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          name?: string
          sort_order?: number
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_categories_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_categories_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "client_categories_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "client_categories_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_categories_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "client_categories_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      client_contacts: {
        Row: {
          client_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          email: string | null
          id: string
          is_primary: boolean
          name: string
          phone: string | null
          role_title: string | null
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          email?: string | null
          id?: string
          is_primary?: boolean
          name: string
          phone?: string | null
          role_title?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          client_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          email?: string | null
          id?: string
          is_primary?: boolean
          name?: string
          phone?: string | null
          role_title?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_contacts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_contacts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_contacts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_contacts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "client_contacts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "client_contacts_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_contacts_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "client_contacts_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      clients: {
        Row: {
          admin_address: string | null
          calendar_color: number
          category_id: string | null
          created_at: string
          created_by: string | null
          cuit: string | null
          deleted_at: string | null
          id: string
          latitude: number | null
          legal_name: string
          longitude: number | null
          notes: string | null
          photo_path: string | null
          status: Database["public"]["Enums"]["client_status"]
          trade_name: string | null
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          admin_address?: string | null
          calendar_color?: number
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          cuit?: string | null
          deleted_at?: string | null
          id?: string
          latitude?: number | null
          legal_name: string
          longitude?: number | null
          notes?: string | null
          photo_path?: string | null
          status?: Database["public"]["Enums"]["client_status"]
          trade_name?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          admin_address?: string | null
          calendar_color?: number
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          cuit?: string | null
          deleted_at?: string | null
          id?: string
          latitude?: number | null
          legal_name?: string
          longitude?: number | null
          notes?: string | null
          photo_path?: string | null
          status?: Database["public"]["Enums"]["client_status"]
          trade_name?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clients_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "client_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clients_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clients_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "clients_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "clients_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clients_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "clients_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      company_settings: {
        Row: {
          geofence_max_accuracy_m: number
          geofence_radius_m: number
          id: number
          location_consent_text: string | null
          location_consent_updated_at: string | null
          logo_path: string | null
          name: string | null
          photo_retention_days: number
          support_phone: string | null
          updated_at: string
          updated_by: string | null
          video_retention_days: number
        }
        ComputedFields: never
        Insert: {
          geofence_max_accuracy_m?: number
          geofence_radius_m?: number
          id: number
          location_consent_text?: string | null
          location_consent_updated_at?: string | null
          logo_path?: string | null
          name?: string | null
          photo_retention_days?: number
          support_phone?: string | null
          updated_at?: string
          updated_by?: string | null
          video_retention_days?: number
        }
        Update: {
          geofence_max_accuracy_m?: number
          geofence_radius_m?: number
          id?: number
          location_consent_text?: string | null
          location_consent_updated_at?: string | null
          logo_path?: string | null
          name?: string | null
          photo_retention_days?: number
          support_phone?: string | null
          updated_at?: string
          updated_by?: string | null
          video_retention_days?: number
        }
        Relationships: [
          {
            foreignKeyName: "company_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "company_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      employee_availability: {
        Row: {
          created_at: string
          created_by: string | null
          employee_id: string
          end_time: string
          id: string
          start_time: string
          updated_at: string | null
          updated_by: string | null
          weekday: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          employee_id: string
          end_time: string
          id?: string
          start_time: string
          updated_at?: string | null
          updated_by?: string | null
          weekday: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          employee_id?: string
          end_time?: string
          id?: string
          start_time?: string
          updated_at?: string | null
          updated_by?: string | null
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "employee_availability_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_availability_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "employee_availability_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "employee_availability_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "employee_availability_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "v_employee_ratings"
            referencedColumns: ["employee_id"]
          },
          {
            foreignKeyName: "employee_availability_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "v_employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "employee_availability_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_availability_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "employee_availability_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      employee_bank_details: {
        Row: {
          alias: string | null
          bank_name: string | null
          cbu: string | null
          created_at: string
          created_by: string | null
          profile_id: string
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          alias?: string | null
          bank_name?: string | null
          cbu?: string | null
          created_at?: string
          created_by?: string | null
          profile_id: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          alias?: string | null
          bank_name?: string | null
          cbu?: string | null
          created_at?: string
          created_by?: string | null
          profile_id?: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employee_bank_details_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_bank_details_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "employee_bank_details_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "employee_bank_details_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "employee_bank_details_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "v_employee_ratings"
            referencedColumns: ["employee_id"]
          },
          {
            foreignKeyName: "employee_bank_details_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "v_employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "employee_bank_details_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_bank_details_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "employee_bank_details_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      employee_calendar_notes: {
        Row: {
          body: string
          color: number | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          employee_id: string
          id: string
          note_date: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          color?: number | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          employee_id: string
          id?: string
          note_date: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          body?: string
          color?: number | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          employee_id?: string
          id?: string
          note_date?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employee_calendar_notes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_calendar_notes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "employee_calendar_notes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "employee_calendar_notes_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "employee_calendar_notes_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "v_employee_ratings"
            referencedColumns: ["employee_id"]
          },
          {
            foreignKeyName: "employee_calendar_notes_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "v_employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "employee_calendar_notes_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_calendar_notes_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "employee_calendar_notes_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      employee_client_permissions: {
        Row: {
          client_id: string
          created_at: string
          created_by: string | null
          employee_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          created_by?: string | null
          employee_id: string
        }
        Update: {
          client_id?: string
          created_at?: string
          created_by?: string | null
          employee_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "employee_client_permissions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_client_permissions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_client_permissions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_client_permissions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "employee_client_permissions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "employee_client_permissions_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "employee_client_permissions_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "v_employee_ratings"
            referencedColumns: ["employee_id"]
          },
          {
            foreignKeyName: "employee_client_permissions_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "v_employees"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      employee_leaves: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          employee_id: string
          ends_on: string | null
          id: string
          reason: string | null
          starts_on: string
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          employee_id: string
          ends_on?: string | null
          id?: string
          reason?: string | null
          starts_on: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          employee_id?: string
          ends_on?: string | null
          id?: string
          reason?: string | null
          starts_on?: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employee_leaves_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_leaves_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "employee_leaves_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "employee_leaves_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "employee_leaves_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "v_employee_ratings"
            referencedColumns: ["employee_id"]
          },
          {
            foreignKeyName: "employee_leaves_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "v_employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "employee_leaves_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_leaves_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "employee_leaves_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      employee_week_boards: {
        Row: {
          blocks: NonNullable<Json>
          employee_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          blocks?: NonNullable<Json>
          employee_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          blocks?: NonNullable<Json>
          employee_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employee_week_boards_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: true
            referencedRelation: "employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "employee_week_boards_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: true
            referencedRelation: "v_employee_ratings"
            referencedColumns: ["employee_id"]
          },
          {
            foreignKeyName: "employee_week_boards_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: true
            referencedRelation: "v_employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "employee_week_boards_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_week_boards_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "employee_week_boards_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      employees: {
        Row: {
          address: string | null
          birth_date: string | null
          created_at: string
          created_by: string | null
          cuil: string | null
          deleted_at: string | null
          dni: string
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          emergency_contact_relationship: string | null
          employee_number: number
          hire_date: string | null
          notes: string | null
          profile_id: string
          status: Database["public"]["Enums"]["employee_status"]
          terminated_at: string | null
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          birth_date?: string | null
          created_at?: string
          created_by?: string | null
          cuil?: string | null
          deleted_at?: string | null
          dni: string
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          emergency_contact_relationship?: string | null
          employee_number?: number
          hire_date?: string | null
          notes?: string | null
          profile_id: string
          status?: Database["public"]["Enums"]["employee_status"]
          terminated_at?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          address?: string | null
          birth_date?: string | null
          created_at?: string
          created_by?: string | null
          cuil?: string | null
          deleted_at?: string | null
          dni?: string
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          emergency_contact_relationship?: string | null
          employee_number?: number
          hire_date?: string | null
          notes?: string | null
          profile_id?: string
          status?: Database["public"]["Enums"]["employee_status"]
          terminated_at?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employees_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employees_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "employees_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "employees_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employees_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "employees_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "employees_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employees_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "employees_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      holidays: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          holiday_date: string | null
          id: string
          name: string | null
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          holiday_date?: string | null
          id?: string
          name?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          holiday_date?: string | null
          id?: string
          name?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "holidays_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "holidays_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "holidays_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "holidays_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "holidays_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "holidays_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_path: string | null
          contact_email: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          first_name: string
          high_contrast: boolean
          id: string
          is_active: boolean
          last_name: string
          last_seen_changes_at: string | null
          location_consent_at: string | null
          phone: string | null
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_path?: string | null
          contact_email?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          first_name: string
          high_contrast?: boolean
          id: string
          is_active?: boolean
          last_name: string
          last_seen_changes_at?: string | null
          location_consent_at?: string | null
          phone?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          avatar_path?: string | null
          contact_email?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          first_name?: string
          high_contrast?: boolean
          id?: string
          is_active?: boolean
          last_name?: string
          last_seen_changes_at?: string | null
          location_consent_at?: string | null
          phone?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "profiles_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "profiles_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "profiles_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      rating_criteria: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          position: number
          title: string
          updated_at: string | null
          updated_by: string | null
          valid_from: string
          valid_to: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          position: number
          title: string
          updated_at?: string | null
          updated_by?: string | null
          valid_from?: string
          valid_to?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          position?: number
          title?: string
          updated_at?: string | null
          updated_by?: string | null
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rating_criteria_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rating_criteria_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "rating_criteria_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "rating_criteria_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rating_criteria_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "rating_criteria_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      ratings: {
        Row: {
          assignment_id: string
          comment: string | null
          created_at: string
          created_by: string | null
          id: string
          score: number
          supervision_id: string
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          comment?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          score: number
          supervision_id: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          assignment_id?: string
          comment?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          score?: number
          supervision_id?: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ratings_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ratings_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "v_assignments_board"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ratings_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "v_my_history"
            referencedColumns: ["assignment_id"]
          },
          {
            foreignKeyName: "ratings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ratings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "ratings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "ratings_supervision_id_fkey"
            columns: ["supervision_id"]
            isOneToOne: false
            referencedRelation: "supervisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ratings_supervision_id_fkey"
            columns: ["supervision_id"]
            isOneToOne: false
            referencedRelation: "v_my_supervisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ratings_supervision_id_fkey"
            columns: ["supervision_id"]
            isOneToOne: false
            referencedRelation: "v_supervisions_admin"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ratings_supervision_id_fkey"
            columns: ["supervision_id"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervision_id"]
          },
          {
            foreignKeyName: "ratings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ratings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "ratings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      security_events: {
        Row: {
          actor_id: string | null
          created_at: string
          details: Json | null
          event_type: Database["public"]["Enums"]["security_event_type"]
          id: string
          ip: unknown
          target_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          details?: Json | null
          event_type: Database["public"]["Enums"]["security_event_type"]
          id?: string
          ip?: unknown
          target_id?: string | null
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          details?: Json | null
          event_type?: Database["public"]["Enums"]["security_event_type"]
          id?: string
          ip?: unknown
          target_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "security_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "security_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "security_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "security_events_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "security_events_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "security_events_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      service_fixed_employees: {
        Row: {
          created_at: string
          created_by: string | null
          employee_id: string
          service_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          employee_id: string
          service_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          employee_id?: string
          service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_fixed_employees_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_fixed_employees_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "service_fixed_employees_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "service_fixed_employees_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "service_fixed_employees_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "v_employee_ratings"
            referencedColumns: ["employee_id"]
          },
          {
            foreignKeyName: "service_fixed_employees_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "v_employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "service_fixed_employees_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          client_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          end_time: string
          id: string
          max_hours_month: number | null
          min_hours_month: number | null
          name: string
          notes: string | null
          open_ended: boolean
          required_staff: number
          requires_photos: boolean
          site_id: string
          start_time: string
          status: Database["public"]["Enums"]["service_status"]
          updated_at: string | null
          updated_by: string | null
          valid_from: string
          valid_to: string | null
          weekdays: number[]
          weeks_of_month: number[] | null
          works_on_holidays: boolean
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          end_time: string
          id?: string
          max_hours_month?: number | null
          min_hours_month?: number | null
          name: string
          notes?: string | null
          open_ended?: boolean
          required_staff?: number
          requires_photos?: boolean
          site_id: string
          start_time: string
          status?: Database["public"]["Enums"]["service_status"]
          updated_at?: string | null
          updated_by?: string | null
          valid_from: string
          valid_to?: string | null
          weekdays: number[]
          weeks_of_month?: number[] | null
          works_on_holidays?: boolean
        }
        Update: {
          client_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          end_time?: string
          id?: string
          max_hours_month?: number | null
          min_hours_month?: number | null
          name?: string
          notes?: string | null
          open_ended?: boolean
          required_staff?: number
          requires_photos?: boolean
          site_id?: string
          start_time?: string
          status?: Database["public"]["Enums"]["service_status"]
          updated_at?: string | null
          updated_by?: string | null
          valid_from?: string
          valid_to?: string | null
          weekdays?: number[]
          weeks_of_month?: number[] | null
          works_on_holidays?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "services_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "services_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "services_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "services_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "services_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "services_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id", "client_id"]
          },
          {
            foreignKeyName: "services_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "v_site_contacts"
            referencedColumns: ["site_id", "client_id"]
          },
          {
            foreignKeyName: "services_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "v_sites_day_status"
            referencedColumns: ["site_id", "client_id"]
          },
          {
            foreignKeyName: "services_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "services_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "services_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      shift_media: {
        Row: {
          assignment_id: string | null
          captured_at: string | null
          confirmed_at: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          duration_s: number | null
          expired_at: string | null
          height: number | null
          id: string
          keep: boolean
          kept_at: string | null
          kept_by: string | null
          kind: Database["public"]["Enums"]["media_kind"]
          removed_at: string | null
          removed_by: string | null
          shift_id: string
          size_bytes: number
          storage_path: string
          supervision_id: string | null
          thumb_path: string
          updated_at: string | null
          updated_by: string | null
          uploaded_by: string
          width: number | null
        }
        ComputedFields: never
        Insert: {
          assignment_id?: string | null
          captured_at?: string | null
          confirmed_at?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          duration_s?: number | null
          expired_at?: string | null
          height?: number | null
          id?: string
          keep?: boolean
          kept_at?: string | null
          kept_by?: string | null
          kind: Database["public"]["Enums"]["media_kind"]
          removed_at?: string | null
          removed_by?: string | null
          shift_id: string
          size_bytes: number
          storage_path: string
          supervision_id?: string | null
          thumb_path: string
          updated_at?: string | null
          updated_by?: string | null
          uploaded_by: string
          width?: number | null
        }
        Update: {
          assignment_id?: string | null
          captured_at?: string | null
          confirmed_at?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          duration_s?: number | null
          expired_at?: string | null
          height?: number | null
          id?: string
          keep?: boolean
          kept_at?: string | null
          kept_by?: string | null
          kind?: Database["public"]["Enums"]["media_kind"]
          removed_at?: string | null
          removed_by?: string | null
          shift_id?: string
          size_bytes?: number
          storage_path?: string
          supervision_id?: string | null
          thumb_path?: string
          updated_at?: string | null
          updated_by?: string | null
          uploaded_by?: string
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "shift_media_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_media_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "v_assignments_board"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_media_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "v_my_history"
            referencedColumns: ["assignment_id"]
          },
          {
            foreignKeyName: "shift_media_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_media_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "shift_media_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "shift_media_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_media_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "shift_media_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "shift_media_kept_by_fkey"
            columns: ["kept_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_media_kept_by_fkey"
            columns: ["kept_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "shift_media_kept_by_fkey"
            columns: ["kept_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "shift_media_removed_by_fkey"
            columns: ["removed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_media_removed_by_fkey"
            columns: ["removed_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "shift_media_removed_by_fkey"
            columns: ["removed_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "shift_media_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_media_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "v_shifts_board"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_media_supervision_id_fkey"
            columns: ["supervision_id"]
            isOneToOne: false
            referencedRelation: "supervisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_media_supervision_id_fkey"
            columns: ["supervision_id"]
            isOneToOne: false
            referencedRelation: "v_my_supervisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_media_supervision_id_fkey"
            columns: ["supervision_id"]
            isOneToOne: false
            referencedRelation: "v_supervisions_admin"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_media_supervision_id_fkey"
            columns: ["supervision_id"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervision_id"]
          },
          {
            foreignKeyName: "shift_media_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_media_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "shift_media_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "shift_media_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_media_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "shift_media_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      shift_observations: {
        Row: {
          created_at: string
          created_by: string | null
          observation: string | null
          shift_id: string
          show_in_print: boolean
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          observation?: string | null
          shift_id: string
          show_in_print?: boolean
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          observation?: string | null
          shift_id?: string
          show_in_print?: boolean
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shift_observations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_observations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "shift_observations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "shift_observations_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: true
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_observations_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: true
            referencedRelation: "v_shifts_board"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_observations_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_observations_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "shift_observations_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      shift_tasks: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_required: boolean
          not_done_reason: string | null
          position: number
          shift_id: string
          status: Database["public"]["Enums"]["task_status"]
          status_changed_at: string | null
          status_changed_by: string | null
          title: string
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_required: boolean
          not_done_reason?: string | null
          position: number
          shift_id: string
          status?: Database["public"]["Enums"]["task_status"]
          status_changed_at?: string | null
          status_changed_by?: string | null
          title: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_required?: boolean
          not_done_reason?: string | null
          position?: number
          shift_id?: string
          status?: Database["public"]["Enums"]["task_status"]
          status_changed_at?: string | null
          status_changed_by?: string | null
          title?: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shift_tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "shift_tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "shift_tasks_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_tasks_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "v_shifts_board"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_tasks_status_changed_by_fkey"
            columns: ["status_changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_tasks_status_changed_by_fkey"
            columns: ["status_changed_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "shift_tasks_status_changed_by_fkey"
            columns: ["status_changed_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "shift_tasks_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_tasks_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "shift_tasks_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      shifts: {
        Row: {
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          checklist_template_id: string | null
          client_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          end_time: string
          ends_at: string | null
          generated: boolean
          id: string
          notes: string | null
          open_ended: boolean
          required_staff: number
          requires_photos: boolean
          series_id: string | null
          service_id: string | null
          shift_date: string
          site_id: string
          start_time: string
          starts_at: string | null
          status: Database["public"]["Enums"]["shift_status"]
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          checklist_template_id?: string | null
          client_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          end_time: string
          ends_at?: never
          generated?: boolean
          id?: string
          notes?: string | null
          open_ended?: boolean
          required_staff: number
          requires_photos?: boolean
          series_id?: string | null
          service_id?: string | null
          shift_date: string
          site_id: string
          start_time: string
          starts_at?: never
          status?: Database["public"]["Enums"]["shift_status"]
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          checklist_template_id?: string | null
          client_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          end_time?: string
          ends_at?: never
          generated?: boolean
          id?: string
          notes?: string | null
          open_ended?: boolean
          required_staff?: number
          requires_photos?: boolean
          series_id?: string | null
          service_id?: string | null
          shift_date?: string
          site_id?: string
          start_time?: string
          starts_at?: never
          status?: Database["public"]["Enums"]["shift_status"]
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shifts_cancelled_by_fkey"
            columns: ["cancelled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_cancelled_by_fkey"
            columns: ["cancelled_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "shifts_cancelled_by_fkey"
            columns: ["cancelled_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "shifts_checklist_template_id_fkey"
            columns: ["checklist_template_id"]
            isOneToOne: false
            referencedRelation: "checklist_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "shifts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "shifts_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id", "client_id"]
          },
          {
            foreignKeyName: "shifts_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "v_site_contacts"
            referencedColumns: ["site_id", "client_id"]
          },
          {
            foreignKeyName: "shifts_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "v_sites_day_status"
            referencedColumns: ["site_id", "client_id"]
          },
          {
            foreignKeyName: "shifts_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "shifts_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      sites: {
        Row: {
          access_instructions: string | null
          address: string
          building_hours: string | null
          city: string | null
          client_id: string
          contact_name: string | null
          contact_phone: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          geofence_radius_m: number | null
          id: string
          latitude: number | null
          longitude: number | null
          name: string
          phone_restricted: boolean
          photos_not_allowed: boolean
          restrictions_notes: string | null
          status: Database["public"]["Enums"]["site_status"]
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          access_instructions?: string | null
          address: string
          building_hours?: string | null
          city?: string | null
          client_id: string
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          geofence_radius_m?: number | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          name: string
          phone_restricted?: boolean
          photos_not_allowed?: boolean
          restrictions_notes?: string | null
          status?: Database["public"]["Enums"]["site_status"]
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          access_instructions?: string | null
          address?: string
          building_hours?: string | null
          city?: string | null
          client_id?: string
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          geofence_radius_m?: number | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          name?: string
          phone_restricted?: boolean
          photos_not_allowed?: boolean
          restrictions_notes?: string | null
          status?: Database["public"]["Enums"]["site_status"]
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sites_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sites_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sites_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sites_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "sites_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "sites_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sites_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "sites_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      stock_count_lines: {
        Row: {
          count_id: string
          counted_qty: number
          difference: number
          supply_id: string
          system_qty: number
        }
        ComputedFields: never
        Insert: {
          count_id: string
          counted_qty: number
          difference: number
          supply_id: string
          system_qty: number
        }
        Update: {
          count_id?: string
          counted_qty?: number
          difference?: number
          supply_id?: string
          system_qty?: number
        }
        Relationships: [
          {
            foreignKeyName: "stock_count_lines_count_id_fkey"
            columns: ["count_id"]
            isOneToOne: false
            referencedRelation: "stock_counts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_count_lines_count_id_fkey"
            columns: ["count_id"]
            isOneToOne: false
            referencedRelation: "v_stock_counts_admin"
            referencedColumns: ["count_id"]
          },
          {
            foreignKeyName: "stock_count_lines_supply_id_fkey"
            columns: ["supply_id"]
            isOneToOne: false
            referencedRelation: "supplies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_count_lines_supply_id_fkey"
            columns: ["supply_id"]
            isOneToOne: false
            referencedRelation: "v_stock_admin"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_counts: {
        Row: {
          counted_at: string
          created_at: string
          created_by: string
          id: string
          notes: string | null
          reviewer_id: string | null
          reviewer_name: string | null
        }
        ComputedFields: never
        Insert: {
          counted_at: string
          created_at?: string
          created_by: string
          id?: string
          notes?: string | null
          reviewer_id?: string | null
          reviewer_name?: string | null
        }
        Update: {
          counted_at?: string
          created_at?: string
          created_by?: string
          id?: string
          notes?: string | null
          reviewer_id?: string | null
          reviewer_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_counts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_counts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "stock_counts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "stock_counts_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_counts_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "stock_counts_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      stock_movement_lines: {
        Row: {
          id: string
          movement_id: string
          qty_delta: number
          stock_after: number
          supply_id: string
          unit_cost: number
          unit_sale: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          movement_id: string
          qty_delta: number
          stock_after: number
          supply_id: string
          unit_cost: number
          unit_sale: number
        }
        Update: {
          id?: string
          movement_id?: string
          qty_delta?: number
          stock_after?: number
          supply_id?: string
          unit_cost?: number
          unit_sale?: number
        }
        Relationships: [
          {
            foreignKeyName: "stock_movement_lines_movement_id_fkey"
            columns: ["movement_id"]
            isOneToOne: false
            referencedRelation: "stock_movements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movement_lines_movement_id_fkey"
            columns: ["movement_id"]
            isOneToOne: false
            referencedRelation: "v_stock_movements_admin"
            referencedColumns: ["movement_id"]
          },
          {
            foreignKeyName: "stock_movement_lines_supply_id_fkey"
            columns: ["supply_id"]
            isOneToOne: false
            referencedRelation: "supplies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movement_lines_supply_id_fkey"
            columns: ["supply_id"]
            isOneToOne: false
            referencedRelation: "v_stock_admin"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          count_id: string | null
          document_number: string | null
          id: string
          kind: Database["public"]["Enums"]["stock_movement_kind"]
          note: string | null
          person_id: string | null
          reason: Database["public"]["Enums"]["stock_adjustment_reason"] | null
          recorded_at: string
          recorded_by: string
          reverses_id: string | null
          shift_id: string | null
          site_id: string | null
          supplier: string | null
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          count_id?: string | null
          document_number?: string | null
          id?: string
          kind: Database["public"]["Enums"]["stock_movement_kind"]
          note?: string | null
          person_id?: string | null
          reason?: Database["public"]["Enums"]["stock_adjustment_reason"] | null
          recorded_at?: string
          recorded_by: string
          reverses_id?: string | null
          shift_id?: string | null
          site_id?: string | null
          supplier?: string | null
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          count_id?: string | null
          document_number?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["stock_movement_kind"]
          note?: string | null
          person_id?: string | null
          reason?: Database["public"]["Enums"]["stock_adjustment_reason"] | null
          recorded_at?: string
          recorded_by?: string
          reverses_id?: string | null
          shift_id?: string | null
          site_id?: string | null
          supplier?: string | null
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_count_id_fkey"
            columns: ["count_id"]
            isOneToOne: false
            referencedRelation: "stock_counts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_count_id_fkey"
            columns: ["count_id"]
            isOneToOne: false
            referencedRelation: "v_stock_counts_admin"
            referencedColumns: ["count_id"]
          },
          {
            foreignKeyName: "stock_movements_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "stock_movements_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "stock_movements_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "stock_movements_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "stock_movements_reverses_id_fkey"
            columns: ["reverses_id"]
            isOneToOne: false
            referencedRelation: "stock_movements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_reverses_id_fkey"
            columns: ["reverses_id"]
            isOneToOne: false
            referencedRelation: "v_stock_movements_admin"
            referencedColumns: ["movement_id"]
          },
          {
            foreignKeyName: "stock_movements_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "v_shifts_board"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "v_site_contacts"
            referencedColumns: ["site_id"]
          },
          {
            foreignKeyName: "stock_movements_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "v_sites_day_status"
            referencedColumns: ["site_id"]
          },
          {
            foreignKeyName: "stock_movements_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "stock_movements_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      supervision_attendance: {
        Row: {
          accuracy_m: number | null
          created_at: string
          geo_override_at: string | null
          geo_override_by: string | null
          geo_override_reason: string | null
          geo_status: Database["public"]["Enums"]["geo_status"]
          geo_unvalidated_reason:
            | Database["public"]["Enums"]["geo_unvalidated_reason"]
            | null
          geofence_radius_m: number | null
          id: string
          kind: Database["public"]["Enums"]["attendance_kind"]
          latitude: number | null
          longitude: number | null
          outside_reason: string | null
          recorded_at: string
          site_distance_m: number | null
          supervision_id: string
        }
        ComputedFields: never
        Insert: {
          accuracy_m?: number | null
          created_at?: string
          geo_override_at?: string | null
          geo_override_by?: string | null
          geo_override_reason?: string | null
          geo_status?: Database["public"]["Enums"]["geo_status"]
          geo_unvalidated_reason?:
            | Database["public"]["Enums"]["geo_unvalidated_reason"]
            | null
          geofence_radius_m?: number | null
          id?: string
          kind: Database["public"]["Enums"]["attendance_kind"]
          latitude?: number | null
          longitude?: number | null
          outside_reason?: string | null
          recorded_at: string
          site_distance_m?: number | null
          supervision_id: string
        }
        Update: {
          accuracy_m?: number | null
          created_at?: string
          geo_override_at?: string | null
          geo_override_by?: string | null
          geo_override_reason?: string | null
          geo_status?: Database["public"]["Enums"]["geo_status"]
          geo_unvalidated_reason?:
            | Database["public"]["Enums"]["geo_unvalidated_reason"]
            | null
          geofence_radius_m?: number | null
          id?: string
          kind?: Database["public"]["Enums"]["attendance_kind"]
          latitude?: number | null
          longitude?: number | null
          outside_reason?: string | null
          recorded_at?: string
          site_distance_m?: number | null
          supervision_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supervision_attendance_geo_override_by_fkey"
            columns: ["geo_override_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervision_attendance_geo_override_by_fkey"
            columns: ["geo_override_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supervision_attendance_geo_override_by_fkey"
            columns: ["geo_override_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "supervision_attendance_supervision_id_fkey"
            columns: ["supervision_id"]
            isOneToOne: false
            referencedRelation: "supervisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervision_attendance_supervision_id_fkey"
            columns: ["supervision_id"]
            isOneToOne: false
            referencedRelation: "v_my_supervisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervision_attendance_supervision_id_fkey"
            columns: ["supervision_id"]
            isOneToOne: false
            referencedRelation: "v_supervisions_admin"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervision_attendance_supervision_id_fkey"
            columns: ["supervision_id"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervision_id"]
          },
        ]
      }
      supervisions: {
        Row: {
          assigned_at: string
          assigned_by: string | null
          cancel_reason: string | null
          created_at: string
          created_by: string | null
          criteria_snapshot: Json | null
          general_notes: string | null
          id: string
          not_done_reason: string | null
          shift_id: string
          status: Database["public"]["Enums"]["supervision_status"]
          supervisor_id: string
          updated_at: string | null
          updated_by: string | null
          workday_id: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          assigned_by?: string | null
          cancel_reason?: string | null
          created_at?: string
          created_by?: string | null
          criteria_snapshot?: Json | null
          general_notes?: string | null
          id?: string
          not_done_reason?: string | null
          shift_id: string
          status?: Database["public"]["Enums"]["supervision_status"]
          supervisor_id: string
          updated_at?: string | null
          updated_by?: string | null
          workday_id?: string | null
        }
        Update: {
          assigned_at?: string
          assigned_by?: string | null
          cancel_reason?: string | null
          created_at?: string
          created_by?: string | null
          criteria_snapshot?: Json | null
          general_notes?: string | null
          id?: string
          not_done_reason?: string | null
          shift_id?: string
          status?: Database["public"]["Enums"]["supervision_status"]
          supervisor_id?: string
          updated_at?: string | null
          updated_by?: string | null
          workday_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "supervisions_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisions_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supervisions_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "supervisions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supervisions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "supervisions_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisions_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "v_shifts_board"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisions_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supervisions_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "v_employee_ratings"
            referencedColumns: ["employee_id"]
          },
          {
            foreignKeyName: "supervisions_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "v_employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supervisions_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisions_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supervisions_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "supervisions_workday_id_fkey"
            columns: ["workday_id"]
            isOneToOne: false
            referencedRelation: "supervisor_workdays"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisions_workday_id_fkey"
            columns: ["workday_id"]
            isOneToOne: false
            referencedRelation: "v_my_workdays"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisions_workday_id_fkey"
            columns: ["workday_id"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["workday_id"]
          },
          {
            foreignKeyName: "supervisions_workday_id_fkey"
            columns: ["workday_id"]
            isOneToOne: false
            referencedRelation: "v_supervisor_workdays_admin"
            referencedColumns: ["id"]
          },
        ]
      }
      supervisor_priorities: {
        Row: {
          client_id: string | null
          created_at: string
          created_by: string | null
          id: string
          removed_at: string | null
          removed_by: string | null
          site_id: string | null
          supervisor_id: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          removed_at?: string | null
          removed_by?: string | null
          site_id?: string | null
          supervisor_id: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          removed_at?: string | null
          removed_by?: string | null
          site_id?: string | null
          supervisor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supervisor_priorities_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisor_priorities_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisor_priorities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisor_priorities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supervisor_priorities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "supervisor_priorities_removed_by_fkey"
            columns: ["removed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisor_priorities_removed_by_fkey"
            columns: ["removed_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supervisor_priorities_removed_by_fkey"
            columns: ["removed_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "supervisor_priorities_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisor_priorities_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "v_site_contacts"
            referencedColumns: ["site_id"]
          },
          {
            foreignKeyName: "supervisor_priorities_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "v_sites_day_status"
            referencedColumns: ["site_id"]
          },
          {
            foreignKeyName: "supervisor_priorities_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supervisor_priorities_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "v_employee_ratings"
            referencedColumns: ["employee_id"]
          },
          {
            foreignKeyName: "supervisor_priorities_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "v_employees"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      supervisor_workday_events: {
        Row: {
          accuracy_m: number | null
          corrected_at: string | null
          corrected_by: string | null
          corrected_from: string | null
          correction_reason: string | null
          created_at: string
          created_by: string | null
          has_position: boolean | null
          id: string
          kind: Database["public"]["Enums"]["workday_event_kind"]
          latitude: number | null
          longitude: number | null
          reason: string | null
          recorded_at: string
          removed_at: string | null
          removed_by: string | null
          seq: number
          supervision_id: string | null
          workday_id: string
        }
        ComputedFields: never
        Insert: {
          accuracy_m?: number | null
          corrected_at?: string | null
          corrected_by?: string | null
          corrected_from?: string | null
          correction_reason?: string | null
          created_at?: string
          created_by?: string | null
          has_position?: never
          id?: string
          kind: Database["public"]["Enums"]["workday_event_kind"]
          latitude?: number | null
          longitude?: number | null
          reason?: string | null
          recorded_at: string
          removed_at?: string | null
          removed_by?: string | null
          seq?: never
          supervision_id?: string | null
          workday_id: string
        }
        Update: {
          accuracy_m?: number | null
          corrected_at?: string | null
          corrected_by?: string | null
          corrected_from?: string | null
          correction_reason?: string | null
          created_at?: string
          created_by?: string | null
          has_position?: never
          id?: string
          kind?: Database["public"]["Enums"]["workday_event_kind"]
          latitude?: number | null
          longitude?: number | null
          reason?: string | null
          recorded_at?: string
          removed_at?: string | null
          removed_by?: string | null
          seq?: never
          supervision_id?: string | null
          workday_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supervisor_workday_events_corrected_by_fkey"
            columns: ["corrected_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisor_workday_events_corrected_by_fkey"
            columns: ["corrected_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supervisor_workday_events_corrected_by_fkey"
            columns: ["corrected_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "supervisor_workday_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisor_workday_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supervisor_workday_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "supervisor_workday_events_removed_by_fkey"
            columns: ["removed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisor_workday_events_removed_by_fkey"
            columns: ["removed_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supervisor_workday_events_removed_by_fkey"
            columns: ["removed_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "supervisor_workday_events_supervision_id_fkey"
            columns: ["supervision_id"]
            isOneToOne: false
            referencedRelation: "supervisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisor_workday_events_supervision_id_fkey"
            columns: ["supervision_id"]
            isOneToOne: false
            referencedRelation: "v_my_supervisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisor_workday_events_supervision_id_fkey"
            columns: ["supervision_id"]
            isOneToOne: false
            referencedRelation: "v_supervisions_admin"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisor_workday_events_supervision_id_fkey"
            columns: ["supervision_id"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervision_id"]
          },
          {
            foreignKeyName: "supervisor_workday_events_workday_id_fkey"
            columns: ["workday_id"]
            isOneToOne: false
            referencedRelation: "supervisor_workdays"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisor_workday_events_workday_id_fkey"
            columns: ["workday_id"]
            isOneToOne: false
            referencedRelation: "v_my_workdays"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisor_workday_events_workday_id_fkey"
            columns: ["workday_id"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["workday_id"]
          },
          {
            foreignKeyName: "supervisor_workday_events_workday_id_fkey"
            columns: ["workday_id"]
            isOneToOne: false
            referencedRelation: "v_supervisor_workdays_admin"
            referencedColumns: ["id"]
          },
        ]
      }
      supervisor_workdays: {
        Row: {
          auto_closed: boolean
          corrected: boolean
          created_at: string
          created_by: string | null
          ended_at: string | null
          id: string
          started_at: string
          supervisor_id: string
          updated_at: string | null
          updated_by: string | null
          work_date: string
        }
        ComputedFields: never
        Insert: {
          auto_closed?: boolean
          corrected?: boolean
          created_at?: string
          created_by?: string | null
          ended_at?: string | null
          id?: string
          started_at: string
          supervisor_id: string
          updated_at?: string | null
          updated_by?: string | null
          work_date: string
        }
        Update: {
          auto_closed?: boolean
          corrected?: boolean
          created_at?: string
          created_by?: string | null
          ended_at?: string | null
          id?: string
          started_at?: string
          supervisor_id?: string
          updated_at?: string | null
          updated_by?: string | null
          work_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "supervisor_workdays_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisor_workdays_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supervisor_workdays_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "supervisor_workdays_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supervisor_workdays_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "v_employee_ratings"
            referencedColumns: ["employee_id"]
          },
          {
            foreignKeyName: "supervisor_workdays_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "v_employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supervisor_workdays_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisor_workdays_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supervisor_workdays_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      supplies: {
        Row: {
          active: boolean
          category_id: string
          code: string
          cost_price: number
          created_at: string
          created_by: string | null
          id: string
          image_path: string | null
          min_qty: number | null
          name: string
          notes: string | null
          presentation: string | null
          sale_price: number
          stock_qty: number
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category_id: string
          code: string
          cost_price?: number
          created_at?: string
          created_by?: string | null
          id?: string
          image_path?: string | null
          min_qty?: number | null
          name: string
          notes?: string | null
          presentation?: string | null
          sale_price?: number
          stock_qty?: number
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          category_id?: string
          code?: string
          cost_price?: number
          created_at?: string
          created_by?: string | null
          id?: string
          image_path?: string | null
          min_qty?: number | null
          name?: string
          notes?: string | null
          presentation?: string | null
          sale_price?: number
          stock_qty?: number
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "supplies_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "supply_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplies_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplies_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supplies_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "supplies_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplies_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supplies_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      supply_categories: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          id: string
          name: string
          sort_order: number
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          sort_order?: number
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          sort_order?: number
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "supply_categories_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supply_categories_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supply_categories_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "supply_categories_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supply_categories_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supply_categories_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      supply_price_changes: {
        Row: {
          changed_at: string
          changed_by: string | null
          id: string
          new_cost_price: number
          new_sale_price: number
          old_cost_price: number | null
          old_sale_price: number | null
          source: string
          supply_id: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          id?: string
          new_cost_price: number
          new_sale_price: number
          old_cost_price?: number | null
          old_sale_price?: number | null
          source?: string
          supply_id: string
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          id?: string
          new_cost_price?: number
          new_sale_price?: number
          old_cost_price?: number | null
          old_sale_price?: number | null
          source?: string
          supply_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supply_price_changes_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supply_price_changes_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supply_price_changes_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "supply_price_changes_supply_id_fkey"
            columns: ["supply_id"]
            isOneToOne: false
            referencedRelation: "supplies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supply_price_changes_supply_id_fkey"
            columns: ["supply_id"]
            isOneToOne: false
            referencedRelation: "v_stock_admin"
            referencedColumns: ["id"]
          },
        ]
      }
      supply_shortage_reports: {
        Row: {
          comment: string | null
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          reported_by: string
          resolution_note: string | null
          resolved_at: string | null
          resolved_by: string | null
          shift_id: string | null
          site_id: string | null
          status: Database["public"]["Enums"]["supply_shortage_status"]
          supply_id: string | null
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          reported_by: string
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          shift_id?: string | null
          site_id?: string | null
          status?: Database["public"]["Enums"]["supply_shortage_status"]
          supply_id?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          comment?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          reported_by?: string
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          shift_id?: string | null
          site_id?: string | null
          status?: Database["public"]["Enums"]["supply_shortage_status"]
          supply_id?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "supply_shortage_reports_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supply_shortage_reports_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supply_shortage_reports_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "supply_shortage_reports_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supply_shortage_reports_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supply_shortage_reports_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "supply_shortage_reports_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supply_shortage_reports_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supply_shortage_reports_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "supply_shortage_reports_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supply_shortage_reports_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "v_shifts_board"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supply_shortage_reports_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supply_shortage_reports_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "v_site_contacts"
            referencedColumns: ["site_id"]
          },
          {
            foreignKeyName: "supply_shortage_reports_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "v_sites_day_status"
            referencedColumns: ["site_id"]
          },
          {
            foreignKeyName: "supply_shortage_reports_supply_id_fkey"
            columns: ["supply_id"]
            isOneToOne: false
            referencedRelation: "supplies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supply_shortage_reports_supply_id_fkey"
            columns: ["supply_id"]
            isOneToOne: false
            referencedRelation: "v_stock_admin"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supply_shortage_reports_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supply_shortage_reports_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supply_shortage_reports_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      user_roles: {
        Row: {
          granted_at: string
          granted_by: string | null
          profile_id: string
          role: Database["public"]["Enums"]["app_role"]
        }
        ComputedFields: never
        Insert: {
          granted_at?: string
          granted_by?: string | null
          profile_id: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          granted_at?: string
          granted_by?: string | null
          profile_id?: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "user_roles_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "user_roles_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "user_roles_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
    }
    Views: {
      v_agenda_items: {
        Row: {
          address: string | null
          body: string | null
          border_color: number | null
          budget: number | null
          client_id: string | null
          client_name: string | null
          client_person: string | null
          copied_from: string | null
          created_at: string | null
          created_by: string | null
          day: string | null
          days_hours: string | null
          fill_before_resolved: number | null
          fill_color: number | null
          id: string | null
          kind: string | null
          month: string | null
          observation: string | null
          owner_id: string | null
          owner_name: string | null
          people: string | null
          place: string | null
          place_name: string | null
          position: number | null
          remind_from: string | null
          remind_to: string | null
          resolved: boolean | null
          resolved_at: string | null
          series_id: string | null
          shared_with: Json | null
          slot: number | null
          status: string | null
          time_from: string | null
          time_text: string | null
          time_to: string | null
          updated_at: string | null
          updated_by: string | null
          work_type: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          body?: string | null
          border_color?: number | null
          budget?: number | null
          client_id?: string | null
          client_name?: string | null
          client_person?: string | null
          copied_from?: string | null
          created_at?: string | null
          created_by?: string | null
          day?: string | null
          days_hours?: string | null
          fill_before_resolved?: number | null
          fill_color?: number | null
          id?: string | null
          kind?: string | null
          month?: string | null
          observation?: string | null
          owner_id?: string | null
          owner_name?: never
          people?: string | null
          place?: string | null
          place_name?: string | null
          position?: number | null
          remind_from?: string | null
          remind_to?: string | null
          resolved?: boolean | null
          resolved_at?: string | null
          series_id?: string | null
          shared_with?: never
          slot?: number | null
          status?: string | null
          time_from?: string | null
          time_text?: string | null
          time_to?: string | null
          updated_at?: string | null
          updated_by?: string | null
          work_type?: string | null
        }
        Update: {
          address?: string | null
          body?: string | null
          border_color?: number | null
          budget?: number | null
          client_id?: string | null
          client_name?: string | null
          client_person?: string | null
          copied_from?: string | null
          created_at?: string | null
          created_by?: string | null
          day?: string | null
          days_hours?: string | null
          fill_before_resolved?: number | null
          fill_color?: number | null
          id?: string | null
          kind?: string | null
          month?: string | null
          observation?: string | null
          owner_id?: string | null
          owner_name?: never
          people?: string | null
          place?: string | null
          place_name?: string | null
          position?: number | null
          remind_from?: string | null
          remind_to?: string | null
          resolved?: boolean | null
          resolved_at?: string | null
          series_id?: string | null
          shared_with?: never
          slot?: number | null
          status?: string | null
          time_from?: string | null
          time_text?: string | null
          time_to?: string | null
          updated_at?: string | null
          updated_by?: string | null
          work_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agenda_items_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agenda_items_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agenda_items_copied_from_fkey"
            columns: ["copied_from"]
            isOneToOne: false
            referencedRelation: "agenda_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agenda_items_copied_from_fkey"
            columns: ["copied_from"]
            isOneToOne: false
            referencedRelation: "v_agenda_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agenda_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agenda_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "agenda_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "agenda_items_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agenda_items_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "agenda_items_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "agenda_items_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "agenda_series"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agenda_items_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agenda_items_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "agenda_items_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      v_announcement_recipients: {
        Row: {
          announcement_id: string | null
          first_name: string | null
          last_name: string | null
          profile_id: string | null
          read_at: string | null
          roles: string[] | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_announcements_admin: {
        Row: {
          archived_at: string | null
          audience: Database["public"]["Enums"]["announcement_audience"] | null
          body: string | null
          content_updated_at: string | null
          created_at: string | null
          created_by: string | null
          created_by_name: string | null
          id: string | null
          images: Json | null
          read_count: number | null
          recipient_count: number | null
          status: string | null
          title: string | null
          updated_at: string | null
          video_id: string | null
          visible_until: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "announcements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "announcements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      v_assignments_board: {
        Row: {
          check_in_accuracy_m: number | null
          check_in_at: string | null
          check_in_distance_m: number | null
          check_in_geo_overridden: boolean | null
          check_in_geo_reason:
            | Database["public"]["Enums"]["geo_unvalidated_reason"]
            | null
          check_in_geo_status: Database["public"]["Enums"]["geo_status"] | null
          check_in_geofence_radius_m: number | null
          check_in_outside_reason: string | null
          check_in_record_id: string | null
          check_in_recorded_by: string | null
          check_in_source:
            | Database["public"]["Enums"]["attendance_source"]
            | null
          check_in_time_corrected: boolean | null
          check_out_accuracy_m: number | null
          check_out_at: string | null
          check_out_auto_closed: boolean | null
          check_out_distance_m: number | null
          check_out_geo_overridden: boolean | null
          check_out_geo_reason:
            | Database["public"]["Enums"]["geo_unvalidated_reason"]
            | null
          check_out_geo_status: Database["public"]["Enums"]["geo_status"] | null
          check_out_geofence_radius_m: number | null
          check_out_outside_reason: string | null
          check_out_record_id: string | null
          check_out_recorded_by: string | null
          check_out_source:
            | Database["public"]["Enums"]["attendance_source"]
            | null
          check_out_time_corrected: boolean | null
          client_calendar_color: number | null
          client_id: string | null
          client_legal_name: string | null
          created_at: string | null
          created_by: string | null
          display_status: string | null
          effective_end_time: string | null
          effective_ends_at: string | null
          effective_open_ended: boolean | null
          effective_start_time: string | null
          effective_starts_at: string | null
          employee_avatar_path: string | null
          employee_first_name: string | null
          employee_id: string | null
          employee_last_name: string | null
          has_outside_geo: boolean | null
          id: string | null
          last_notice_at: string | null
          last_notice_estimated_arrival_at: string | null
          last_notice_has_certificate: boolean | null
          last_notice_kind: Database["public"]["Enums"]["notice_kind"] | null
          last_notice_minutes_late: number | null
          last_notice_reason_code:
            | Database["public"]["Enums"]["absence_reason"]
            | null
          last_notice_reason_text: string | null
          last_notice_reported_by: string | null
          last_notice_source:
            | Database["public"]["Enums"]["attendance_source"]
            | null
          minutes_early_leave: number | null
          minutes_late: number | null
          notes: string | null
          planned_minutes: number | null
          removed_at: string | null
          removed_by: string | null
          removed_reason: string | null
          shift_date: string | null
          shift_id: string | null
          shift_observation: string | null
          shift_status: Database["public"]["Enums"]["shift_status"] | null
          site_id: string | null
          site_name: string | null
          status: Database["public"]["Enums"]["assignment_status"] | null
          supervision_state: string | null
          supervisor_name: string | null
          updated_at: string | null
          updated_by: string | null
          worked_minutes: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "assignments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "assignments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "assignments_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "assignments_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "v_employee_ratings"
            referencedColumns: ["employee_id"]
          },
          {
            foreignKeyName: "assignments_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "v_employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "assignments_removed_by_fkey"
            columns: ["removed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_removed_by_fkey"
            columns: ["removed_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "assignments_removed_by_fkey"
            columns: ["removed_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "assignments_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "v_shifts_board"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "assignments_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "attendance_notices_reported_by_fkey"
            columns: ["last_notice_reported_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_notices_reported_by_fkey"
            columns: ["last_notice_reported_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "attendance_notices_reported_by_fkey"
            columns: ["last_notice_reported_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "attendance_records_recorded_by_fkey"
            columns: ["check_in_recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_recorded_by_fkey"
            columns: ["check_out_recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_recorded_by_fkey"
            columns: ["check_in_recorded_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "attendance_records_recorded_by_fkey"
            columns: ["check_out_recorded_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "attendance_records_recorded_by_fkey"
            columns: ["check_in_recorded_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "attendance_records_recorded_by_fkey"
            columns: ["check_out_recorded_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "shifts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id", "client_id"]
          },
          {
            foreignKeyName: "shifts_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "v_site_contacts"
            referencedColumns: ["site_id", "client_id"]
          },
          {
            foreignKeyName: "shifts_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "v_sites_day_status"
            referencedColumns: ["site_id", "client_id"]
          },
        ]
      }
      v_clients: {
        Row: {
          active_services_count: number | null
          admin_address: string | null
          calendar_color: number | null
          category_id: string | null
          category_name: string | null
          created_at: string | null
          created_by: string | null
          cuit: string | null
          deleted_at: string | null
          id: string | null
          latitude: number | null
          legal_name: string | null
          longitude: number | null
          notes: string | null
          photo_path: string | null
          sites_count: number | null
          status: Database["public"]["Enums"]["client_status"] | null
          trade_name: string | null
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "clients_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "client_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clients_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clients_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "clients_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "clients_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clients_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "clients_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      v_clients_basic: {
        Row: {
          id: string | null
          legal_name: string | null
          trade_name: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_employee_ratings: {
        Row: {
          employee_id: string | null
          ratings_avg: number | null
          ratings_count: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "employees_profile_id_fkey"
            columns: ["employee_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employees_profile_id_fkey"
            columns: ["employee_id"]
            isOneToOne: true
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "employees_profile_id_fkey"
            columns: ["employee_id"]
            isOneToOne: true
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      v_employees: {
        Row: {
          address: string | null
          avatar_path: string | null
          birth_date: string | null
          contact_email: string | null
          created_at: string | null
          created_by: string | null
          cuil: string | null
          deleted_at: string | null
          dni: string | null
          effective_status: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          emergency_contact_relationship: string | null
          employee_number: number | null
          first_name: string | null
          hire_date: string | null
          last_name: string | null
          notes: string | null
          phone: string | null
          profile_id: string | null
          profile_is_active: boolean | null
          roles: Database["public"]["Enums"]["app_role"][] | null
          status: Database["public"]["Enums"]["employee_status"] | null
          terminated_at: string | null
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "employees_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employees_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "employees_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "employees_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employees_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "employees_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "employees_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employees_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "employees_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      v_my_announcements: {
        Row: {
          audience: Database["public"]["Enums"]["announcement_audience"] | null
          body: string | null
          content_updated_at: string | null
          created_at: string | null
          id: string | null
          images: Json | null
          read_at: string | null
          title: string | null
          video_id: string | null
          visible_until: string | null
          was_edited: boolean | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_my_day: {
        Row: {
          access_instructions: string | null
          assignment_id: string | null
          building_hours: string | null
          changed_since_last_seen: boolean | null
          check_in_at: string | null
          check_in_distance_m: number | null
          check_in_geo_overridden: boolean | null
          check_in_geo_reason:
            | Database["public"]["Enums"]["geo_unvalidated_reason"]
            | null
          check_in_geo_status: Database["public"]["Enums"]["geo_status"] | null
          check_in_geofence_radius_m: number | null
          check_in_recorded_by: string | null
          check_in_source:
            | Database["public"]["Enums"]["attendance_source"]
            | null
          check_in_time_corrected: boolean | null
          check_out_at: string | null
          check_out_distance_m: number | null
          check_out_geo_overridden: boolean | null
          check_out_geo_reason:
            | Database["public"]["Enums"]["geo_unvalidated_reason"]
            | null
          check_out_geo_status: Database["public"]["Enums"]["geo_status"] | null
          check_out_geofence_radius_m: number | null
          check_out_recorded_by: string | null
          check_out_source:
            | Database["public"]["Enums"]["attendance_source"]
            | null
          check_out_time_corrected: boolean | null
          client_id: string | null
          client_legal_name: string | null
          client_trade_name: string | null
          effective_end_time: string | null
          effective_ends_at: string | null
          effective_open_ended: boolean | null
          effective_start_time: string | null
          effective_starts_at: string | null
          geofence_max_accuracy_m: number | null
          is_today: boolean | null
          last_notice_at: string | null
          last_notice_estimated_arrival_at: string | null
          last_notice_has_certificate: boolean | null
          last_notice_kind: Database["public"]["Enums"]["notice_kind"] | null
          last_notice_minutes_late: number | null
          last_notice_reason_code:
            | Database["public"]["Enums"]["absence_reason"]
            | null
          last_notice_reason_text: string | null
          last_notice_reported_by: string | null
          last_notice_source:
            | Database["public"]["Enums"]["attendance_source"]
            | null
          my_photos_count: number | null
          my_videos_count: number | null
          no_checkout: boolean | null
          notes: string | null
          on_the_way_expires_at: string | null
          phone_restricted: boolean | null
          photos_not_allowed: boolean | null
          requires_photos: boolean | null
          restrictions_notes: string | null
          shift_date: string | null
          shift_id: string | null
          shift_notes: string | null
          shift_status: Database["public"]["Enums"]["shift_status"] | null
          site_address: string | null
          site_city: string | null
          site_geofence_radius_m: number | null
          site_id: string | null
          site_latitude: number | null
          site_longitude: number | null
          site_name: string | null
          status: Database["public"]["Enums"]["assignment_status"] | null
          tasks_done: number | null
          tasks_total: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_my_history: {
        Row: {
          access_instructions: string | null
          assignment_id: string | null
          building_hours: string | null
          changed_since_last_seen: boolean | null
          check_in_at: string | null
          check_in_distance_m: number | null
          check_in_geo_overridden: boolean | null
          check_in_geo_reason:
            | Database["public"]["Enums"]["geo_unvalidated_reason"]
            | null
          check_in_geo_status: Database["public"]["Enums"]["geo_status"] | null
          check_in_geofence_radius_m: number | null
          check_in_recorded_by: string | null
          check_in_source:
            | Database["public"]["Enums"]["attendance_source"]
            | null
          check_in_time_corrected: boolean | null
          check_out_at: string | null
          check_out_distance_m: number | null
          check_out_geo_overridden: boolean | null
          check_out_geo_reason:
            | Database["public"]["Enums"]["geo_unvalidated_reason"]
            | null
          check_out_geo_status: Database["public"]["Enums"]["geo_status"] | null
          check_out_geofence_radius_m: number | null
          check_out_recorded_by: string | null
          check_out_source:
            | Database["public"]["Enums"]["attendance_source"]
            | null
          check_out_time_corrected: boolean | null
          client_id: string | null
          client_legal_name: string | null
          client_trade_name: string | null
          effective_end_time: string | null
          effective_ends_at: string | null
          effective_open_ended: boolean | null
          effective_start_time: string | null
          effective_starts_at: string | null
          geofence_max_accuracy_m: number | null
          is_today: boolean | null
          last_notice_at: string | null
          last_notice_estimated_arrival_at: string | null
          last_notice_has_certificate: boolean | null
          last_notice_kind: Database["public"]["Enums"]["notice_kind"] | null
          last_notice_minutes_late: number | null
          last_notice_reason_code:
            | Database["public"]["Enums"]["absence_reason"]
            | null
          last_notice_reason_text: string | null
          last_notice_reported_by: string | null
          last_notice_source:
            | Database["public"]["Enums"]["attendance_source"]
            | null
          my_photos_count: number | null
          my_videos_count: number | null
          no_checkout: boolean | null
          notes: string | null
          on_the_way_expires_at: string | null
          phone_restricted: boolean | null
          photos_not_allowed: boolean | null
          requires_photos: boolean | null
          restrictions_notes: string | null
          shift_date: string | null
          shift_id: string | null
          shift_notes: string | null
          shift_status: Database["public"]["Enums"]["shift_status"] | null
          site_address: string | null
          site_city: string | null
          site_geofence_radius_m: number | null
          site_id: string | null
          site_latitude: number | null
          site_longitude: number | null
          site_name: string | null
          status: Database["public"]["Enums"]["assignment_status"] | null
          tasks_done: number | null
          tasks_total: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "assignments_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "v_shifts_board"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_notices_reported_by_fkey"
            columns: ["last_notice_reported_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_notices_reported_by_fkey"
            columns: ["last_notice_reported_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "attendance_notices_reported_by_fkey"
            columns: ["last_notice_reported_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "attendance_records_recorded_by_fkey"
            columns: ["check_in_recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_recorded_by_fkey"
            columns: ["check_out_recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_recorded_by_fkey"
            columns: ["check_in_recorded_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "attendance_records_recorded_by_fkey"
            columns: ["check_out_recorded_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "attendance_records_recorded_by_fkey"
            columns: ["check_in_recorded_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "attendance_records_recorded_by_fkey"
            columns: ["check_out_recorded_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "shifts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id", "client_id"]
          },
          {
            foreignKeyName: "shifts_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "v_site_contacts"
            referencedColumns: ["site_id", "client_id"]
          },
          {
            foreignKeyName: "shifts_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "v_sites_day_status"
            referencedColumns: ["site_id", "client_id"]
          },
        ]
      }
      v_my_shortage_reports: {
        Row: {
          client_name: string | null
          comment: string | null
          created_at: string | null
          description: string | null
          end_time: string | null
          id: string | null
          resolution_note: string | null
          resolved_at: string | null
          resolved_by_name: string | null
          shift_date: string | null
          shift_id: string | null
          site_id: string | null
          site_name: string | null
          start_time: string | null
          status: Database["public"]["Enums"]["supply_shortage_status"] | null
          supply_code: string | null
          supply_id: string | null
          supply_name: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_my_supervisions: {
        Row: {
          assigned_at: string | null
          assigned_employees: Json | null
          cancel_reason: string | null
          check_in_at: string | null
          check_in_distance_m: number | null
          check_in_geo_overridden: boolean | null
          check_in_geo_reason:
            | Database["public"]["Enums"]["geo_unvalidated_reason"]
            | null
          check_in_geo_status: Database["public"]["Enums"]["geo_status"] | null
          check_in_geofence_radius_m: number | null
          check_out_at: string | null
          check_out_distance_m: number | null
          check_out_geo_overridden: boolean | null
          check_out_geo_reason:
            | Database["public"]["Enums"]["geo_unvalidated_reason"]
            | null
          check_out_geo_status: Database["public"]["Enums"]["geo_status"] | null
          check_out_geofence_radius_m: number | null
          client_id: string | null
          client_legal_name: string | null
          criteria_snapshot: Json | null
          end_time: string | null
          ends_at: string | null
          general_notes: string | null
          geofence_max_accuracy_m: number | null
          id: string | null
          my_photos_count: number | null
          my_videos_count: number | null
          not_done_reason: string | null
          requires_photos: boolean | null
          shift_date: string | null
          shift_id: string | null
          shift_notes: string | null
          shift_open_ended: boolean | null
          site_access_instructions: string | null
          site_address: string | null
          site_building_hours: string | null
          site_city: string | null
          site_geofence_radius_m: number | null
          site_id: string | null
          site_latitude: number | null
          site_longitude: number | null
          site_name: string | null
          site_phone_restricted: boolean | null
          site_photos_not_allowed: boolean | null
          site_restrictions_notes: string | null
          start_time: string | null
          starts_at: string | null
          status: Database["public"]["Enums"]["supervision_status"] | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "shifts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id", "client_id"]
          },
          {
            foreignKeyName: "shifts_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "v_site_contacts"
            referencedColumns: ["site_id", "client_id"]
          },
          {
            foreignKeyName: "shifts_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "v_sites_day_status"
            referencedColumns: ["site_id", "client_id"]
          },
          {
            foreignKeyName: "supervisions_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisions_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "v_shifts_board"
            referencedColumns: ["id"]
          },
        ]
      }
      v_my_withdrawals: {
        Row: {
          client_id: string | null
          client_name: string | null
          end_time: string | null
          lines: Json | null
          movement_id: string | null
          note: string | null
          on_behalf: boolean | null
          recorded_at: string | null
          recorded_by: string | null
          registered_by_name: string | null
          shift_date: string | null
          shift_id: string | null
          site_id: string | null
          site_name: string | null
          start_time: string | null
          total_qty: number | null
          void_reason: string | null
          voided_at: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_my_workdays: {
        Row: {
          auto_close_warning: boolean | null
          auto_closed: boolean | null
          corrected: boolean | null
          created_at: string | null
          ended_at: string | null
          events: Json | null
          id: string | null
          pause_minutes: number | null
          pauses: Json | null
          started_at: string | null
          state: string | null
          supervisions: Json | null
          supervisions_count: number | null
          supervisor_first_name: string | null
          supervisor_id: string | null
          supervisor_last_name: string | null
          updated_at: string | null
          work_date: string | null
          worked_minutes: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "supervisor_workdays_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supervisor_workdays_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "v_employee_ratings"
            referencedColumns: ["employee_id"]
          },
          {
            foreignKeyName: "supervisor_workdays_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "v_employees"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      v_open_shortage_reports: {
        Row: {
          client_name: string | null
          comment: string | null
          created_at: string | null
          description: string | null
          end_time: string | null
          id: string | null
          reported_by: string | null
          reported_by_name: string | null
          shift_date: string | null
          shift_id: string | null
          site_id: string | null
          site_name: string | null
          start_time: string | null
          status: Database["public"]["Enums"]["supply_shortage_status"] | null
          supply_code: string | null
          supply_id: string | null
          supply_label: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_people_basic: {
        Row: {
          avatar_path: string | null
          first_name: string | null
          last_name: string | null
          profile_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_presence_today: {
        Row: {
          accuracy_m: number | null
          check_in_at: string | null
          check_out_at: string | null
          client_id: string | null
          client_legal_name: string | null
          client_trade_name: string | null
          distance_m: number | null
          effective_end_time: string | null
          effective_start_time: string | null
          geo_overridden: boolean | null
          geo_reason:
            | Database["public"]["Enums"]["geo_unvalidated_reason"]
            | null
          geo_status: Database["public"]["Enums"]["geo_status"] | null
          geofence_radius_m: number | null
          in_progress: boolean | null
          kind: string | null
          latitude: number | null
          longitude: number | null
          person_first_name: string | null
          person_id: string | null
          person_last_name: string | null
          record_id: string | null
          shift_date: string | null
          shift_id: string | null
          site_id: string | null
          site_latitude: number | null
          site_longitude: number | null
          site_name: string | null
          site_radius_m: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_public_branding: {
        Row: {
          logo_path: string | null
          name: string | null
          support_phone: string | null
        }
        ComputedFields: never
        Insert: {
          logo_path?: string | null
          name?: string | null
          support_phone?: string | null
        }
        Update: {
          logo_path?: string | null
          name?: string | null
          support_phone?: string | null
        }
        Relationships: []
      }
      v_search: {
        Row: {
          id: string | null
          kind: string | null
          search_text: string | null
          subtitle: string | null
          title: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_shift_media: {
        Row: {
          assignment_id: string | null
          captured_at: string | null
          client_id: string | null
          client_name: string | null
          created_at: string | null
          deleted_at: string | null
          deleted_by: string | null
          deleted_by_first_name: string | null
          deleted_by_last_name: string | null
          duration_s: number | null
          expired_at: string | null
          expires_on: string | null
          has_file: boolean | null
          height: number | null
          id: string | null
          keep: boolean | null
          kept_at: string | null
          kept_by: string | null
          kind: Database["public"]["Enums"]["media_kind"] | null
          retention_days: number | null
          shift_date: string | null
          shift_id: string | null
          site_id: string | null
          site_name: string | null
          size_bytes: number | null
          storage_path: string | null
          supervision_id: string | null
          thumb_path: string | null
          uploaded_by: string | null
          uploader_first_name: string | null
          uploader_last_name: string | null
          uploader_role: string | null
          width: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "shift_media_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_media_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "v_assignments_board"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_media_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "v_my_history"
            referencedColumns: ["assignment_id"]
          },
          {
            foreignKeyName: "shift_media_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_media_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "shift_media_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "shift_media_kept_by_fkey"
            columns: ["kept_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_media_kept_by_fkey"
            columns: ["kept_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "shift_media_kept_by_fkey"
            columns: ["kept_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "shift_media_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_media_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "v_shifts_board"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_media_supervision_id_fkey"
            columns: ["supervision_id"]
            isOneToOne: false
            referencedRelation: "supervisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_media_supervision_id_fkey"
            columns: ["supervision_id"]
            isOneToOne: false
            referencedRelation: "v_my_supervisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_media_supervision_id_fkey"
            columns: ["supervision_id"]
            isOneToOne: false
            referencedRelation: "v_supervisions_admin"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_media_supervision_id_fkey"
            columns: ["supervision_id"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervision_id"]
          },
          {
            foreignKeyName: "shift_media_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_media_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "shift_media_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "shifts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id", "client_id"]
          },
          {
            foreignKeyName: "shifts_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "v_site_contacts"
            referencedColumns: ["site_id", "client_id"]
          },
          {
            foreignKeyName: "shifts_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "v_sites_day_status"
            referencedColumns: ["site_id", "client_id"]
          },
        ]
      }
      v_shift_peers: {
        Row: {
          avatar_path: string | null
          first_name: string | null
          last_name: string | null
          profile_id: string | null
          shift_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_shifts_board: {
        Row: {
          absent_count: number | null
          assigned_count: number | null
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          checklist_template_id: string | null
          client_calendar_color: number | null
          client_id: string | null
          client_legal_name: string | null
          client_trade_name: string | null
          created_at: string | null
          created_by: string | null
          delayed_count: number | null
          deleted_at: string | null
          display_status: string | null
          end_time: string | null
          ends_at: string | null
          finished_count: number | null
          generated: boolean | null
          id: string | null
          no_checkout_count: number | null
          notes: string | null
          open_ended: boolean | null
          present_count: number | null
          required_staff: number | null
          requires_photos: boolean | null
          service_id: string | null
          shift_date: string | null
          show_in_print: boolean | null
          site_city: string | null
          site_id: string | null
          site_name: string | null
          start_time: string | null
          starts_at: string | null
          status: Database["public"]["Enums"]["shift_status"] | null
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "shifts_cancelled_by_fkey"
            columns: ["cancelled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_cancelled_by_fkey"
            columns: ["cancelled_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "shifts_cancelled_by_fkey"
            columns: ["cancelled_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "shifts_checklist_template_id_fkey"
            columns: ["checklist_template_id"]
            isOneToOne: false
            referencedRelation: "checklist_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "shifts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "shifts_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id", "client_id"]
          },
          {
            foreignKeyName: "shifts_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "v_site_contacts"
            referencedColumns: ["site_id", "client_id"]
          },
          {
            foreignKeyName: "shifts_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "v_sites_day_status"
            referencedColumns: ["site_id", "client_id"]
          },
          {
            foreignKeyName: "shifts_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "shifts_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      v_site_contacts: {
        Row: {
          client_id: string | null
          contact_name: string | null
          contact_phone: string | null
          site_id: string | null
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          site_id?: string | null
        }
        Update: {
          client_id?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          site_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sites_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sites_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      v_sites_day_status: {
        Row: {
          client_id: string | null
          client_legal_name: string | null
          client_trade_name: string | null
          day_state: string | null
          finished_count: number | null
          in_progress_count: number | null
          last_ends_at: string | null
          latitude: number | null
          longitude: number | null
          next_starts_at: string | null
          radius_m: number | null
          shifts_count: number | null
          site_id: string | null
          site_name: string | null
          upcoming_count: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "sites_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sites_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      v_stock_admin: {
        Row: {
          active: boolean | null
          category_id: string | null
          category_name: string | null
          category_sort_order: number | null
          code: string | null
          cost_price: number | null
          created_at: string | null
          id: string | null
          image_path: string | null
          min_qty: number | null
          name: string | null
          notes: string | null
          presentation: string | null
          sale_price: number | null
          status: string | null
          stock_qty: number | null
          stock_value: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "supplies_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "supply_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      v_stock_counts_admin: {
        Row: {
          count_id: string | null
          counted_at: string | null
          created_at: string | null
          created_by: string | null
          created_by_name: string | null
          differences_count: number | null
          lines: Json | null
          lines_count: number | null
          movement_id: string | null
          notes: string | null
          reviewer_id: string | null
          reviewer_name: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "stock_counts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_counts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "stock_counts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "stock_counts_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_counts_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "stock_counts_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
        ]
      }
      v_stock_movements_admin: {
        Row: {
          category_id: string | null
          client_id: string | null
          client_name: string | null
          count_counted_at: string | null
          count_id: string | null
          count_reviewer_name: string | null
          document_number: string | null
          end_time: string | null
          kind: Database["public"]["Enums"]["stock_movement_kind"] | null
          line_cost: number | null
          line_id: string | null
          line_sale: number | null
          movement_id: string | null
          note: string | null
          person_id: string | null
          person_name: string | null
          qty_delta: number | null
          reason: Database["public"]["Enums"]["stock_adjustment_reason"] | null
          recorded_at: string | null
          recorded_by: string | null
          recorded_by_name: string | null
          reverses_id: string | null
          shift_date: string | null
          shift_id: string | null
          site_id: string | null
          site_name: string | null
          start_time: string | null
          stock_after: number | null
          supplier: string | null
          supply_code: string | null
          supply_id: string | null
          supply_name: string | null
          supply_presentation: string | null
          unit_cost: number | null
          unit_sale: number | null
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
          voided_by_name: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "sites_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sites_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movement_lines_supply_id_fkey"
            columns: ["supply_id"]
            isOneToOne: false
            referencedRelation: "supplies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movement_lines_supply_id_fkey"
            columns: ["supply_id"]
            isOneToOne: false
            referencedRelation: "v_stock_admin"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_count_id_fkey"
            columns: ["count_id"]
            isOneToOne: false
            referencedRelation: "stock_counts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_count_id_fkey"
            columns: ["count_id"]
            isOneToOne: false
            referencedRelation: "v_stock_counts_admin"
            referencedColumns: ["count_id"]
          },
          {
            foreignKeyName: "stock_movements_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "stock_movements_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "stock_movements_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "stock_movements_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "stock_movements_reverses_id_fkey"
            columns: ["reverses_id"]
            isOneToOne: false
            referencedRelation: "stock_movements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_reverses_id_fkey"
            columns: ["reverses_id"]
            isOneToOne: false
            referencedRelation: "v_stock_movements_admin"
            referencedColumns: ["movement_id"]
          },
          {
            foreignKeyName: "stock_movements_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "v_shifts_board"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "v_site_contacts"
            referencedColumns: ["site_id"]
          },
          {
            foreignKeyName: "stock_movements_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "v_sites_day_status"
            referencedColumns: ["site_id"]
          },
          {
            foreignKeyName: "stock_movements_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "stock_movements_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "supplies_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "supply_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      v_supervisions_admin: {
        Row: {
          assigned_at: string | null
          assigned_by: string | null
          assigned_employees_count: number | null
          cancel_reason: string | null
          check_in_accuracy_m: number | null
          check_in_at: string | null
          check_in_distance_m: number | null
          check_in_geo_overridden: boolean | null
          check_in_geo_reason:
            | Database["public"]["Enums"]["geo_unvalidated_reason"]
            | null
          check_in_geo_status: Database["public"]["Enums"]["geo_status"] | null
          check_in_geofence_radius_m: number | null
          check_in_outside_reason: string | null
          check_in_record_id: string | null
          check_out_accuracy_m: number | null
          check_out_at: string | null
          check_out_distance_m: number | null
          check_out_geo_overridden: boolean | null
          check_out_geo_reason:
            | Database["public"]["Enums"]["geo_unvalidated_reason"]
            | null
          check_out_geo_status: Database["public"]["Enums"]["geo_status"] | null
          check_out_geofence_radius_m: number | null
          check_out_outside_reason: string | null
          check_out_record_id: string | null
          client_id: string | null
          client_legal_name: string | null
          created_at: string | null
          criteria_snapshot: Json | null
          duration_minutes: number | null
          end_time: string | null
          ends_at: string | null
          general_notes: string | null
          id: string | null
          not_done_reason: string | null
          planned_minutes: number | null
          ratings_avg: number | null
          ratings_count: number | null
          shift_date: string | null
          shift_id: string | null
          shift_open_ended: boolean | null
          site_id: string | null
          site_name: string | null
          start_time: string | null
          starts_at: string | null
          status: Database["public"]["Enums"]["supervision_status"] | null
          supervisor_first_name: string | null
          supervisor_id: string | null
          supervisor_last_name: string | null
          unclosed: boolean | null
          updated_at: string | null
          workday_auto_closed: boolean | null
          workday_id: string | null
          worked_minutes: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "shifts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id", "client_id"]
          },
          {
            foreignKeyName: "shifts_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "v_site_contacts"
            referencedColumns: ["site_id", "client_id"]
          },
          {
            foreignKeyName: "shifts_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "v_sites_day_status"
            referencedColumns: ["site_id", "client_id"]
          },
          {
            foreignKeyName: "supervisions_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisions_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "v_announcement_recipients"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supervisions_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["supervisor_id"]
          },
          {
            foreignKeyName: "supervisions_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisions_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "v_shifts_board"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisions_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supervisions_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "v_employee_ratings"
            referencedColumns: ["employee_id"]
          },
          {
            foreignKeyName: "supervisions_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "v_employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supervisions_workday_id_fkey"
            columns: ["workday_id"]
            isOneToOne: false
            referencedRelation: "supervisor_workdays"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisions_workday_id_fkey"
            columns: ["workday_id"]
            isOneToOne: false
            referencedRelation: "v_my_workdays"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisions_workday_id_fkey"
            columns: ["workday_id"]
            isOneToOne: false
            referencedRelation: "v_supervisor_status"
            referencedColumns: ["workday_id"]
          },
          {
            foreignKeyName: "supervisions_workday_id_fkey"
            columns: ["workday_id"]
            isOneToOne: false
            referencedRelation: "v_supervisor_workdays_admin"
            referencedColumns: ["id"]
          },
        ]
      }
      v_supervisor_status: {
        Row: {
          accuracy_m: number | null
          auto_closed: boolean | null
          avatar_path: string | null
          client_id: string | null
          client_legal_name: string | null
          corrected: boolean | null
          ended_at: string | null
          first_name: string | null
          last_event_at: string | null
          last_event_id: string | null
          last_event_kind:
            | Database["public"]["Enums"]["workday_event_kind"]
            | null
          last_name: string | null
          latitude: number | null
          longitude: number | null
          on_leave: boolean | null
          pause_reason: string | null
          position_at: string | null
          site_id: string | null
          site_name: string | null
          started_at: string | null
          status: string | null
          supervision_id: string | null
          supervisor_id: string | null
          work_date: string | null
          workday_id: string | null
          worked_minutes: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "shifts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id", "client_id"]
          },
          {
            foreignKeyName: "shifts_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "v_site_contacts"
            referencedColumns: ["site_id", "client_id"]
          },
          {
            foreignKeyName: "shifts_site_id_client_id_fkey"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "v_sites_day_status"
            referencedColumns: ["site_id", "client_id"]
          },
        ]
      }
      v_supervisor_today: {
        Row: {
          access_instructions: string | null
          assigned_employees: Json | null
          building_hours: string | null
          client_id: string | null
          client_legal_name: string | null
          client_trade_name: string | null
          display_state: string | null
          end_time: string | null
          ends_at: string | null
          is_priority: boolean | null
          max_accuracy_m: number | null
          my_supervision_id: string | null
          my_supervision_status:
            | Database["public"]["Enums"]["supervision_status"]
            | null
          open_ended: boolean | null
          phone_restricted: boolean | null
          photos_not_allowed: boolean | null
          priority_kind: string | null
          required_staff: number | null
          restrictions_notes: string | null
          shift_date: string | null
          shift_id: string | null
          shift_status: Database["public"]["Enums"]["shift_status"] | null
          site_address: string | null
          site_city: string | null
          site_id: string | null
          site_latitude: number | null
          site_longitude: number | null
          site_name: string | null
          site_radius_m: number | null
          start_time: string | null
          starts_at: string | null
          supervisors: Json | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_supervisor_upcoming: {
        Row: {
          access_instructions: string | null
          assigned_employees: Json | null
          building_hours: string | null
          client_id: string | null
          client_legal_name: string | null
          client_trade_name: string | null
          display_state: string | null
          end_time: string | null
          ends_at: string | null
          is_priority: boolean | null
          max_accuracy_m: number | null
          my_supervision_id: string | null
          my_supervision_status:
            | Database["public"]["Enums"]["supervision_status"]
            | null
          open_ended: boolean | null
          phone_restricted: boolean | null
          photos_not_allowed: boolean | null
          priority_kind: string | null
          required_staff: number | null
          restrictions_notes: string | null
          shift_date: string | null
          shift_id: string | null
          shift_status: Database["public"]["Enums"]["shift_status"] | null
          site_address: string | null
          site_city: string | null
          site_id: string | null
          site_latitude: number | null
          site_longitude: number | null
          site_name: string | null
          site_radius_m: number | null
          start_time: string | null
          starts_at: string | null
          supervisors: Json | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_supervisor_workdays_admin: {
        Row: {
          auto_close_warning: boolean | null
          auto_closed: boolean | null
          corrected: boolean | null
          created_at: string | null
          ended_at: string | null
          events: Json | null
          id: string | null
          is_open: boolean | null
          list_status: string | null
          open_pause_event_id: string | null
          open_supervision_id: string | null
          pause_minutes: number | null
          pauses: Json | null
          started_at: string | null
          state: string | null
          supervisions: Json | null
          supervisions_count: number | null
          supervisor_avatar_path: string | null
          supervisor_employee_number: number | null
          supervisor_first_name: string | null
          supervisor_id: string | null
          supervisor_last_name: string | null
          updated_at: string | null
          work_date: string | null
          worked_minutes: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "supervisor_workdays_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "supervisor_workdays_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "v_employee_ratings"
            referencedColumns: ["employee_id"]
          },
          {
            foreignKeyName: "supervisor_workdays_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "v_employees"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      v_supply_catalog: {
        Row: {
          category_id: string | null
          category_name: string | null
          category_sort_order: number | null
          code: string | null
          id: string | null
          image_path: string | null
          name: string | null
          out_of_stock: boolean | null
          presentation: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_supply_consumption_by_client: {
        Row: {
          category_id: string | null
          client_id: string | null
          client_name: string | null
          cost_total: number | null
          day: string | null
          qty: number | null
          sale_total: number | null
          site_id: string | null
          site_name: string | null
          supply_code: string | null
          supply_id: string | null
          supply_name: string | null
          supply_presentation: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "sites_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sites_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movement_lines_supply_id_fkey"
            columns: ["supply_id"]
            isOneToOne: false
            referencedRelation: "supplies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movement_lines_supply_id_fkey"
            columns: ["supply_id"]
            isOneToOne: false
            referencedRelation: "v_stock_admin"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "v_site_contacts"
            referencedColumns: ["site_id"]
          },
          {
            foreignKeyName: "stock_movements_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "v_sites_day_status"
            referencedColumns: ["site_id"]
          },
          {
            foreignKeyName: "supplies_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "supply_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      v_withdrawal_people: {
        Row: {
          display_name: string | null
          employee_number: number | null
          id: string | null
          roles: string[] | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_withdrawal_shift_options: {
        Row: {
          client_id: string | null
          client_name: string | null
          end_time: string | null
          is_assigned: boolean | null
          is_priority: boolean | null
          open_ended: boolean | null
          priority_kind: string | null
          shift_date: string | null
          shift_id: string | null
          shift_status: Database["public"]["Enums"]["shift_status"] | null
          site_id: string | null
          site_name: string | null
          start_time: string | null
          starts_at: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_withdrawal_shift_options_admin: {
        Row: {
          assigned_employee_ids: string[] | null
          client_id: string | null
          client_name: string | null
          end_time: string | null
          open_ended: boolean | null
          shift_date: string | null
          shift_id: string | null
          shift_status: Database["public"]["Enums"]["shift_status"] | null
          site_id: string | null
          site_name: string | null
          start_time: string | null
          starts_at: string | null
          supervisor_ids: string[] | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_withdrawal_site_options: {
        Row: {
          client_id: string | null
          client_name: string | null
          is_priority: boolean | null
          priority_kind: string | null
          site_id: string | null
          site_name: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_withdrawal_site_options_admin: {
        Row: {
          client_id: string | null
          client_name: string | null
          site_id: string | null
          site_name: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      accept_location_consent: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      acknowledge_announcement: {
        Args: { p_id: string }
        Returns: {
          announcement_id: string
          profile_id: string
          read_at: string
        }
        SetofOptions: {
          from: "*"
          to: "announcement_reads"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      add_announcement_image: {
        Args: {
          p_announcement_id: string
          p_height: number
          p_size_bytes: number
          p_storage_path: string
          p_thumb_path?: string
          p_width: number
        }
        Returns: {
          announcement_id: string
          created_at: string
          created_by: string | null
          height: number
          id: string
          position: number
          size_bytes: number
          storage_path: string
          thumb_path: string | null
          width: number
        }
        SetofOptions: {
          from: "*"
          to: "announcement_images"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      add_employee_record: {
        Args: { p_employee: Json; p_profile_id: string }
        Returns: {
          address: string | null
          birth_date: string | null
          created_at: string
          created_by: string | null
          cuil: string | null
          deleted_at: string | null
          dni: string
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          emergency_contact_relationship: string | null
          employee_number: number
          hire_date: string | null
          notes: string | null
          profile_id: string
          status: Database["public"]["Enums"]["employee_status"]
          terminated_at: string | null
          updated_at: string | null
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "employees"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      adjust_stock: {
        Args: {
          p_delta: number
          p_note?: string
          p_reason: Database["public"]["Enums"]["stock_adjustment_reason"]
          p_supply_id: string
        }
        Returns: Json
      }
      admin_add_workday_pause: {
        Args: {
          p_ends_at: string
          p_pause_reason?: string
          p_reason: string
          p_starts_at: string
          p_workday_id: string
        }
        Returns: Json
      }
      admin_close_workday_pause: {
        Args: { p_at?: string; p_event_id: string; p_reason: string }
        Returns: Json
      }
      admin_correct_supervision_time: {
        Args: {
          p_end_at?: string
          p_reason: string
          p_start_at?: string
          p_supervision_id: string
        }
        Returns: Json
      }
      admin_correct_workday_event: {
        Args: {
          p_event_id: string
          p_new_time?: string
          p_pause_reason?: string
          p_reason: string
          p_remove?: boolean
        }
        Returns: Json
      }
      admin_create_user_records: {
        Args: {
          p_actor_id: string
          p_employee?: Json
          p_first_name: string
          p_last_name: string
          p_phone?: string
          p_profile_id: string
          p_roles: Database["public"]["Enums"]["app_role"][]
        }
        Returns: Json
      }
      admin_end_workday: {
        Args: { p_at?: string; p_reason: string; p_workday_id: string }
        Returns: Json
      }
      admin_find_orphan_account: { Args: { p_email: string }; Returns: string }
      admin_record_attendance: {
        Args: {
          p_assignment_id: string
          p_at?: string
          p_kind: Database["public"]["Enums"]["attendance_kind"]
          p_reason?: string
        }
        Returns: {
          accuracy_m: number | null
          assignment_id: string
          auto_closed: boolean
          created_at: string
          geo_override_at: string | null
          geo_override_by: string | null
          geo_override_reason: string | null
          geo_status: Database["public"]["Enums"]["geo_status"]
          geo_unvalidated_reason:
            | Database["public"]["Enums"]["geo_unvalidated_reason"]
            | null
          geofence_radius_m: number | null
          id: string
          kind: Database["public"]["Enums"]["attendance_kind"]
          latitude: number | null
          longitude: number | null
          outside_reason: string | null
          reason: string | null
          recorded_at: string
          recorded_by: string | null
          site_distance_m: number | null
          source: Database["public"]["Enums"]["attendance_source"]
          time_corrected_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "attendance_records"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_record_workday: {
        Args: {
          p_ended_at?: string
          p_reason: string
          p_started_at: string
          p_supervisor_id: string
          p_work_date: string
        }
        Returns: Json
      }
      admin_revoke_user_sessions: {
        Args: { p_profile_id: string }
        Returns: undefined
      }
      admin_users_directory: {
        Args: Record<PropertyKey, never>
        Returns: {
          dni: string
          email: string
          employee_number: number
          profile_id: string
        }[]
      }
      apply_service_changes: {
        Args: {
          p_create_missing?: boolean
          p_from_date: string
          p_previous?: Json
          p_service_id: string
        }
        Returns: Json
      }
      apply_service_fixed_employees: {
        Args: { p_from_date: string; p_service_id: string }
        Returns: Json
      }
      archive_announcement: {
        Args: { p_id: string }
        Returns: {
          archived_at: string | null
          archived_by: string | null
          audience: Database["public"]["Enums"]["announcement_audience"]
          body: string
          content_updated_at: string
          created_at: string
          created_by: string | null
          id: string
          title: string
          updated_at: string | null
          updated_by: string | null
          video_id: string | null
          visible_until: string | null
        }
        SetofOptions: {
          from: "*"
          to: "announcements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      assign_employee: {
        Args: {
          p_employee_id: string
          p_end?: string
          p_shift_id: string
          p_start?: string
        }
        Returns: Json
      }
      assign_supervision: {
        Args: { p_shift_id: string; p_supervisor_id: string }
        Returns: Json
      }
      begin_shift_media: {
        Args: {
          p_captured_at?: string
          p_duration_s?: number
          p_height?: number
          p_kind: Database["public"]["Enums"]["media_kind"]
          p_mime_type: string
          p_shift_id: string
          p_size_bytes: number
          p_thumb_size_bytes: number
          p_width?: number
        }
        Returns: Json
      }
      cancel_shift: {
        Args: { p_reason: string; p_shift_id: string }
        Returns: {
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          checklist_template_id: string | null
          client_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          end_time: string
          ends_at: string | null
          generated: boolean
          id: string
          notes: string | null
          open_ended: boolean
          required_staff: number
          requires_photos: boolean
          series_id: string | null
          service_id: string | null
          shift_date: string
          site_id: string
          start_time: string
          starts_at: string | null
          status: Database["public"]["Enums"]["shift_status"]
          updated_at: string | null
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "shifts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      cancel_shift_with_moves: {
        Args: { p_moves?: Json; p_reason: string; p_shift_id: string }
        Returns: Json
      }
      cancel_supervision: {
        Args: { p_reason: string; p_supervision_id: string }
        Returns: {
          assigned_at: string
          assigned_by: string | null
          cancel_reason: string | null
          created_at: string
          created_by: string | null
          criteria_snapshot: Json | null
          general_notes: string | null
          id: string
          not_done_reason: string | null
          shift_id: string
          status: Database["public"]["Enums"]["supervision_status"]
          supervisor_id: string
          updated_at: string | null
          updated_by: string | null
          workday_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "supervisions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      client_service_summary: {
        Args: { p_client_id: string; p_from: string; p_to: string }
        Returns: Json
      }
      clients_worked_minutes: {
        Args: { p_from: string; p_to: string }
        Returns: {
          client_id: string
          worked_minutes: number
        }[]
      }
      clone_checklist_template: {
        Args: { p_client_id: string; p_site_id: string }
        Returns: {
          client_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          is_active: boolean
          name: string
          site_id: string | null
          updated_at: string | null
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "checklist_templates"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      close_assignment: {
        Args: { p_assignment_id: string; p_at?: string; p_reason: string }
        Returns: {
          accuracy_m: number | null
          assignment_id: string
          auto_closed: boolean
          created_at: string
          geo_override_at: string | null
          geo_override_by: string | null
          geo_override_reason: string | null
          geo_status: Database["public"]["Enums"]["geo_status"]
          geo_unvalidated_reason:
            | Database["public"]["Enums"]["geo_unvalidated_reason"]
            | null
          geofence_radius_m: number | null
          id: string
          kind: Database["public"]["Enums"]["attendance_kind"]
          latitude: number | null
          longitude: number | null
          outside_reason: string | null
          reason: string | null
          recorded_at: string
          recorded_by: string | null
          site_distance_m: number | null
          source: Database["public"]["Enums"]["attendance_source"]
          time_corrected_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "attendance_records"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      complete_supervision: {
        Args: {
          p_accuracy?: number
          p_general_notes?: string
          p_geo_reason?: string
          p_lat?: number
          p_lng?: number
          p_outside_reason?: string
          p_supervision_id: string
        }
        Returns: {
          assigned_at: string
          assigned_by: string | null
          cancel_reason: string | null
          created_at: string
          created_by: string | null
          criteria_snapshot: Json | null
          general_notes: string | null
          id: string
          not_done_reason: string | null
          shift_id: string
          status: Database["public"]["Enums"]["supervision_status"]
          supervisor_id: string
          updated_at: string | null
          updated_by: string | null
          workday_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "supervisions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      confirm_shift_media: {
        Args: { p_media_id: string }
        Returns: {
          assignment_id: string | null
          captured_at: string | null
          confirmed_at: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          duration_s: number | null
          expired_at: string | null
          height: number | null
          id: string
          keep: boolean
          kept_at: string | null
          kept_by: string | null
          kind: Database["public"]["Enums"]["media_kind"]
          removed_at: string | null
          removed_by: string | null
          shift_id: string
          size_bytes: number
          storage_path: string
          supervision_id: string | null
          thumb_path: string
          updated_at: string | null
          updated_by: string | null
          uploaded_by: string
          width: number | null
        }
        SetofOptions: {
          from: "*"
          to: "shift_media"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      correct_assignment: {
        Args: {
          p_assignment_id: string
          p_cancel_original_if_empty?: boolean
          p_check_in_at?: string
          p_check_out_at?: string
          p_new_shift?: Json
          p_raise_staff?: boolean
          p_reason: string
          p_target_shift_id?: string
        }
        Returns: Json
      }
      correct_assignment_preview: {
        Args: {
          p_assignment_id: string
          p_new_date?: string
          p_new_end?: string
          p_new_open_ended?: boolean
          p_new_start?: string
          p_target_shift_id?: string
        }
        Returns: Json
      }
      correct_attendance_time: {
        Args: { p_new_time: string; p_reason: string; p_record_id: string }
        Returns: {
          accuracy_m: number | null
          assignment_id: string
          auto_closed: boolean
          created_at: string
          geo_override_at: string | null
          geo_override_by: string | null
          geo_override_reason: string | null
          geo_status: Database["public"]["Enums"]["geo_status"]
          geo_unvalidated_reason:
            | Database["public"]["Enums"]["geo_unvalidated_reason"]
            | null
          geofence_radius_m: number | null
          id: string
          kind: Database["public"]["Enums"]["attendance_kind"]
          latitude: number | null
          longitude: number | null
          outside_reason: string | null
          reason: string | null
          recorded_at: string
          recorded_by: string | null
          site_distance_m: number | null
          source: Database["public"]["Enums"]["attendance_source"]
          time_corrected_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "attendance_records"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      count_outdated_template_shifts: {
        Args: { p_client_id: string; p_site_id?: string }
        Returns: number
      }
      create_agenda_series: {
        Args: {
          p_border_color?: number
          p_dates?: string[]
          p_end?: string
          p_fields?: Json
          p_fill_color?: number
          p_from_item_id?: string
          p_include_holidays?: boolean
          p_mode: string
          p_share_with?: string[]
          p_start?: string
          p_weekdays?: number[]
          p_weeks_of_month?: number[]
        }
        Returns: Json
      }
      create_announcement: {
        Args: {
          p_audience: Database["public"]["Enums"]["announcement_audience"]
          p_body: string
          p_recipient_ids?: string[]
          p_title: string
          p_video_id?: string
          p_visible_until?: string
        }
        Returns: {
          archived_at: string | null
          archived_by: string | null
          audience: Database["public"]["Enums"]["announcement_audience"]
          body: string
          content_updated_at: string
          created_at: string
          created_by: string | null
          id: string
          title: string
          updated_at: string | null
          updated_by: string | null
          video_id: string | null
          visible_until: string | null
        }
        SetofOptions: {
          from: "*"
          to: "announcements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_shift: {
        Args: {
          p_client_id: string
          p_date: string
          p_employee_ids?: string[]
          p_end: string
          p_notes?: string
          p_open_ended?: boolean
          p_required_staff: number
          p_requires_photos?: boolean
          p_service_id?: string
          p_show_in_print?: boolean
          p_site_id: string
          p_start: string
        }
        Returns: Json
      }
      create_shift_series: {
        Args: {
          p_client_id: string
          p_employee_ids?: string[]
          p_end: string
          p_exclude_dates?: string[]
          p_from: string
          p_notes?: string
          p_open_ended?: boolean
          p_required_staff: number
          p_requires_photos?: boolean
          p_show_in_print?: boolean
          p_site_id: string
          p_start: string
          p_to: string
          p_weekdays: number[]
          p_weeks_of_month?: number[]
          p_works_on_holidays?: boolean
        }
        Returns: Json
      }
      delete_agenda_item: {
        Args: { p_id: string }
        Returns: {
          address: string | null
          body: string | null
          border_color: number | null
          budget: number | null
          client_id: string | null
          client_name: string | null
          client_person: string | null
          copied_from: string | null
          created_at: string
          created_by: string | null
          day: string | null
          days_hours: string | null
          fill_before_resolved: number | null
          fill_color: number | null
          id: string
          kind: string
          month: string
          observation: string | null
          owner_id: string
          people: string | null
          place: string | null
          place_name: string | null
          position: number
          remind_from: string | null
          remind_to: string | null
          resolved: boolean
          resolved_at: string | null
          series_id: string | null
          slot: number | null
          status: string
          time_from: string | null
          time_text: string | null
          time_to: string | null
          updated_at: string
          updated_by: string | null
          work_type: string | null
        }
        SetofOptions: {
          from: "*"
          to: "agenda_items"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      delete_agenda_series_from: { Args: { p_item_id: string }; Returns: Json }
      delete_agenda_staff_line: {
        Args: { p_id: string }
        Returns: {
          body: string
          created_at: string
          created_by: string | null
          day: string
          employee_id: string
          id: string
          position: number
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "agenda_staff_lines"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      delete_employee_calendar_note: {
        Args: { p_note_id: string }
        Returns: {
          body: string
          color: number | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          employee_id: string
          id: string
          note_date: string
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "employee_calendar_notes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      delete_service: { Args: { p_service_id: string }; Returns: Json }
      delete_shift_media: { Args: { p_ids: string[] }; Returns: Json }
      discard_supervision: {
        Args: { p_supervision_id: string }
        Returns: {
          assigned_at: string
          assigned_by: string | null
          cancel_reason: string | null
          created_at: string
          created_by: string | null
          criteria_snapshot: Json | null
          general_notes: string | null
          id: string
          not_done_reason: string | null
          shift_id: string
          status: Database["public"]["Enums"]["supervision_status"]
          supervisor_id: string
          updated_at: string | null
          updated_by: string | null
          workday_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "supervisions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      dismiss_attention: {
        Args: { p_assignment_id?: string; p_kind: string; p_shift_id: string }
        Returns: {
          assignment_id: string | null
          dismissed_at: string
          dismissed_by: string
          id: string
          kind: string
          shift_id: string
        }
        SetofOptions: {
          from: "*"
          to: "attention_dismissals"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      duplicate_agenda_item_to_next_month: {
        Args: { p_id: string }
        Returns: {
          address: string | null
          body: string | null
          border_color: number | null
          budget: number | null
          client_id: string | null
          client_name: string | null
          client_person: string | null
          copied_from: string | null
          created_at: string
          created_by: string | null
          day: string | null
          days_hours: string | null
          fill_before_resolved: number | null
          fill_color: number | null
          id: string
          kind: string
          month: string
          observation: string | null
          owner_id: string
          people: string | null
          place: string | null
          place_name: string | null
          position: number
          remind_from: string | null
          remind_to: string | null
          resolved: boolean
          resolved_at: string | null
          series_id: string | null
          slot: number | null
          status: string
          time_from: string | null
          time_text: string | null
          time_to: string | null
          updated_at: string
          updated_by: string | null
          work_type: string | null
        }
        SetofOptions: {
          from: "*"
          to: "agenda_items"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      employee_fixed_gaps: {
        Args: { p_employee_id: string; p_from: string; p_to: string }
        Returns: {
          calendar_color: number
          client_id: string
          client_name: string
          detail: Json
          end_time: string
          open_ended: boolean
          reason: string
          service_id: string
          service_name: string
          shift_date: string
          shift_id: string
          shift_status: Database["public"]["Enums"]["shift_status"]
          site_id: string
          site_name: string
          start_time: string
        }[]
      }
      employee_fixed_pattern: {
        Args: { p_employee_id: string }
        Returns: {
          calendar_color: number
          client_id: string
          client_name: string
          end_time: string
          open_ended: boolean
          service_id: string
          service_name: string
          site_id: string
          site_name: string
          start_time: string
          valid_from: string
          valid_to: string
          weekdays: number[]
          weeks_of_month: number[]
        }[]
      }
      end_workday: {
        Args: { p_accuracy?: number; p_lat?: number; p_lng?: number }
        Returns: Json
      }
      evidence_cleanup_candidates: {
        Args: { p_limit?: number }
        Returns: {
          media_id: string
          reason: string
          storage_path: string
          thumb_path: string
        }[]
      }
      evidence_cleanup_mark: { Args: { p_ids: string[] }; Returns: number }
      find_clients_by_cuit: {
        Args: { p_cuit: string; p_exclude_client_id?: string }
        Returns: {
          cuit: string
          id: string
          legal_name: string
          trade_name: string
        }[]
      }
      generate_shifts: {
        Args: { p_month: number; p_service_id?: string; p_year: number }
        Returns: Json
      }
      geo_distance_m: {
        Args: { p_lat1: number; p_lat2: number; p_lng1: number; p_lng2: number }
        Returns: number
      }
      geo_evaluate: {
        Args: {
          p_accuracy: number
          p_lat: number
          p_lng: number
          p_max_accuracy?: number
          p_radius: number
          p_site_lat: number
          p_site_lng: number
        }
        Returns: {
          distance_m: number
          reason: Database["public"]["Enums"]["geo_unvalidated_reason"]
          status: Database["public"]["Enums"]["geo_status"]
        }[]
      }
      get_agenda_month: {
        Args: { p_month: string }
        Returns: {
          address: string | null
          body: string | null
          border_color: number | null
          budget: number | null
          client_id: string | null
          client_name: string | null
          client_person: string | null
          copied_from: string | null
          created_at: string | null
          created_by: string | null
          day: string | null
          days_hours: string | null
          fill_before_resolved: number | null
          fill_color: number | null
          id: string | null
          kind: string | null
          month: string | null
          observation: string | null
          owner_id: string | null
          owner_name: string | null
          people: string | null
          place: string | null
          place_name: string | null
          position: number | null
          remind_from: string | null
          remind_to: string | null
          resolved: boolean | null
          resolved_at: string | null
          series_id: string | null
          shared_with: Json | null
          slot: number | null
          status: string | null
          time_from: string | null
          time_text: string | null
          time_to: string | null
          updated_at: string | null
          updated_by: string | null
          work_type: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "v_agenda_items"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_agenda_series: { Args: { p_series_id: string }; Returns: Json }
      get_attendance_location: {
        Args: { p_record_id: string; p_record_type: string }
        Returns: Json
      }
      get_coordinator_employee_calendar: {
        Args: { p_employee_id: string; p_from: string; p_to: string }
        Returns: Json
      }
      get_coordinator_employees: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_path: string
          employee_number: number
          first_name: string
          is_coordinator: boolean
          last_name: string
          profile_id: string
        }[]
      }
      get_employee_week_board: {
        Args: { p_employee_id: string }
        Returns: Json
      }
      get_leave_conflicts: {
        Args: { p_employee_id: string; p_ends_on?: string; p_starts_on: string }
        Returns: {
          assignment_id: string
          client_id: string
          client_name: string
          detail: Json
          end_time: string
          open_ended: boolean
          service_id: string
          service_name: string
          shift_date: string
          shift_id: string
          shift_status: Database["public"]["Enums"]["shift_status"]
          site_id: string
          site_name: string
          start_time: string
        }[]
      }
      get_my_services: {
        Args: { p_from: string; p_to: string }
        Returns: {
          access_instructions: string | null
          assignment_id: string | null
          building_hours: string | null
          changed_since_last_seen: boolean | null
          check_in_at: string | null
          check_in_distance_m: number | null
          check_in_geo_overridden: boolean | null
          check_in_geo_reason:
            | Database["public"]["Enums"]["geo_unvalidated_reason"]
            | null
          check_in_geo_status: Database["public"]["Enums"]["geo_status"] | null
          check_in_geofence_radius_m: number | null
          check_in_recorded_by: string | null
          check_in_source:
            | Database["public"]["Enums"]["attendance_source"]
            | null
          check_in_time_corrected: boolean | null
          check_out_at: string | null
          check_out_distance_m: number | null
          check_out_geo_overridden: boolean | null
          check_out_geo_reason:
            | Database["public"]["Enums"]["geo_unvalidated_reason"]
            | null
          check_out_geo_status: Database["public"]["Enums"]["geo_status"] | null
          check_out_geofence_radius_m: number | null
          check_out_recorded_by: string | null
          check_out_source:
            | Database["public"]["Enums"]["attendance_source"]
            | null
          check_out_time_corrected: boolean | null
          client_id: string | null
          client_legal_name: string | null
          client_trade_name: string | null
          effective_end_time: string | null
          effective_ends_at: string | null
          effective_open_ended: boolean | null
          effective_start_time: string | null
          effective_starts_at: string | null
          geofence_max_accuracy_m: number | null
          is_today: boolean | null
          last_notice_at: string | null
          last_notice_estimated_arrival_at: string | null
          last_notice_has_certificate: boolean | null
          last_notice_kind: Database["public"]["Enums"]["notice_kind"] | null
          last_notice_minutes_late: number | null
          last_notice_reason_code:
            | Database["public"]["Enums"]["absence_reason"]
            | null
          last_notice_reason_text: string | null
          last_notice_reported_by: string | null
          last_notice_source:
            | Database["public"]["Enums"]["attendance_source"]
            | null
          my_photos_count: number | null
          my_videos_count: number | null
          no_checkout: boolean | null
          notes: string | null
          on_the_way_expires_at: string | null
          phone_restricted: boolean | null
          photos_not_allowed: boolean | null
          requires_photos: boolean | null
          restrictions_notes: string | null
          shift_date: string | null
          shift_id: string | null
          shift_notes: string | null
          shift_status: Database["public"]["Enums"]["shift_status"] | null
          site_address: string | null
          site_city: string | null
          site_geofence_radius_m: number | null
          site_id: string | null
          site_latitude: number | null
          site_longitude: number | null
          site_name: string | null
          status: Database["public"]["Enums"]["assignment_status"] | null
          tasks_done: number | null
          tasks_total: number | null
        }[]
        SetofOptions: {
          from: "*"
          to: "v_my_day"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_shift_date_warnings: {
        Args: {
          p_date: string
          p_end?: string
          p_shift_id: string
          p_start?: string
        }
        Returns: Json
      }
      get_stock_summary: { Args: Record<PropertyKey, never>; Returns: Json }
      get_supervisor_shifts: {
        Args: { p_from: string; p_to: string }
        Returns: {
          access_instructions: string
          assigned_employees: Json
          building_hours: string
          client_id: string
          client_legal_name: string
          client_trade_name: string
          display_state: string
          end_time: string
          ends_at: string
          is_priority: boolean
          max_accuracy_m: number
          my_supervision_id: string
          my_supervision_status: Database["public"]["Enums"]["supervision_status"]
          open_ended: boolean
          phone_restricted: boolean
          photos_not_allowed: boolean
          priority_kind: string
          required_staff: number
          restrictions_notes: string
          shift_date: string
          shift_id: string
          shift_status: Database["public"]["Enums"]["shift_status"]
          site_address: string
          site_city: string
          site_id: string
          site_latitude: number
          site_longitude: number
          site_name: string
          site_radius_m: number
          start_time: string
          starts_at: string
          supervisors: Json
        }[]
      }
      holiday_shift_conflicts: { Args: { p_date: string }; Returns: Json }
      list_employee_calendar_notes: {
        Args: { p_employee_id: string; p_from: string; p_to: string }
        Returns: {
          body: string
          color: number
          created_at: string
          created_by: string
          created_by_name: string
          employee_id: string
          id: string
          note_date: string
          updated_at: string
          updated_by: string
          updated_by_name: string
        }[]
      }
      map_active_sites: {
        Args: Record<PropertyKey, never>
        Returns: {
          client_calendar_color: number
          client_id: string
          client_legal_name: string
          client_trade_name: string
          services: Json
          site_city: string
          site_id: string
          site_latitude: number
          site_longitude: number
          site_name: string
        }[]
      }
      mark_agenda_item_client: {
        Args: { p_client_id: string; p_id: string }
        Returns: {
          address: string | null
          body: string | null
          border_color: number | null
          budget: number | null
          client_id: string | null
          client_name: string | null
          client_person: string | null
          copied_from: string | null
          created_at: string
          created_by: string | null
          day: string | null
          days_hours: string | null
          fill_before_resolved: number | null
          fill_color: number | null
          id: string
          kind: string
          month: string
          observation: string | null
          owner_id: string
          people: string | null
          place: string | null
          place_name: string | null
          position: number
          remind_from: string | null
          remind_to: string | null
          resolved: boolean
          resolved_at: string | null
          series_id: string | null
          slot: number | null
          status: string
          time_from: string | null
          time_text: string | null
          time_to: string | null
          updated_at: string
          updated_by: string | null
          work_type: string | null
        }
        SetofOptions: {
          from: "*"
          to: "agenda_items"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      mark_changes_seen: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_path: string | null
          contact_email: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          first_name: string
          high_contrast: boolean
          id: string
          is_active: boolean
          last_name: string
          last_seen_changes_at: string | null
          location_consent_at: string | null
          phone: string | null
          updated_at: string | null
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      mark_supervision_not_done: {
        Args: { p_reason: string; p_supervision_id: string }
        Returns: {
          assigned_at: string
          assigned_by: string | null
          cancel_reason: string | null
          created_at: string
          created_by: string | null
          criteria_snapshot: Json | null
          general_notes: string | null
          id: string
          not_done_reason: string | null
          shift_id: string
          status: Database["public"]["Enums"]["supervision_status"]
          supervisor_id: string
          updated_at: string | null
          updated_by: string | null
          workday_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "supervisions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      move_assignment: {
        Args: {
          p_assignment_id: string
          p_end?: string
          p_start?: string
          p_target_shift_id: string
        }
        Returns: Json
      }
      move_assignment_to_new_shift: {
        Args: {
          p_assignment_id: string
          p_date: string
          p_end: string
          p_start: string
        }
        Returns: Json
      }
      notify_absence: {
        Args: {
          p_assignment_id: string
          p_has_certificate?: boolean
          p_reason_code?: Database["public"]["Enums"]["absence_reason"]
          p_reason_text?: string
        }
        Returns: {
          assignment_id: string
          created_at: string
          estimated_arrival_at: string | null
          has_certificate: boolean | null
          id: string
          kind: Database["public"]["Enums"]["notice_kind"]
          minutes_late: number | null
          reason_code: Database["public"]["Enums"]["absence_reason"] | null
          reason_text: string | null
          reported_by: string | null
          source: Database["public"]["Enums"]["attendance_source"]
          updated_at: string | null
          updated_by: string | null
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "attendance_notices"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      notify_delay: {
        Args: {
          p_assignment_id: string
          p_minutes: number
          p_reason_text?: string
        }
        Returns: {
          assignment_id: string
          created_at: string
          estimated_arrival_at: string | null
          has_certificate: boolean | null
          id: string
          kind: Database["public"]["Enums"]["notice_kind"]
          minutes_late: number | null
          reason_code: Database["public"]["Enums"]["absence_reason"] | null
          reason_text: string | null
          reported_by: string | null
          source: Database["public"]["Enums"]["attendance_source"]
          updated_at: string | null
          updated_by: string | null
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "attendance_notices"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      notify_on_the_way: {
        Args: { p_assignment_id: string; p_eta_minutes?: number }
        Returns: {
          assignment_id: string
          created_at: string
          estimated_arrival_at: string | null
          has_certificate: boolean | null
          id: string
          kind: Database["public"]["Enums"]["notice_kind"]
          minutes_late: number | null
          reason_code: Database["public"]["Enums"]["absence_reason"] | null
          reason_text: string | null
          reported_by: string | null
          source: Database["public"]["Enums"]["attendance_source"]
          updated_at: string | null
          updated_by: string | null
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "attendance_notices"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      override_geo_validation: {
        Args: { p_reason: string; p_record_id: string; p_record_type: string }
        Returns: Json
      }
      owner_delete_client: {
        Args: { p_client_id: string; p_confirm_name: string }
        Returns: Json
      }
      owner_delete_employee: {
        Args: { p_confirm_name: string; p_employee_id: string }
        Returns: Json
      }
      owner_delete_preview_client: {
        Args: { p_client_id: string }
        Returns: Json
      }
      owner_delete_preview_employee: {
        Args: { p_employee_id: string }
        Returns: Json
      }
      owner_delete_preview_service: {
        Args: { p_service_id: string }
        Returns: Json
      }
      owner_delete_preview_service_shifts: {
        Args: { p_from_date: string; p_service_id: string }
        Returns: Json
      }
      owner_delete_preview_shift: {
        Args: { p_shift_id: string }
        Returns: Json
      }
      owner_delete_preview_site: { Args: { p_site_id: string }; Returns: Json }
      owner_delete_service: {
        Args: { p_confirm_name: string; p_service_id: string }
        Returns: Json
      }
      owner_delete_service_shifts: {
        Args: {
          p_confirm_name: string
          p_from_date: string
          p_service_id: string
        }
        Returns: Json
      }
      owner_delete_shift: { Args: { p_shift_id: string }; Returns: Json }
      owner_delete_site: {
        Args: { p_confirm_name: string; p_site_id: string }
        Returns: Json
      }
      pause_workday: {
        Args: {
          p_accuracy?: number
          p_lat?: number
          p_lng?: number
          p_reason?: string
        }
        Returns: Json
      }
      preview_agenda_series: {
        Args: {
          p_dates?: string[]
          p_end?: string
          p_include_holidays?: boolean
          p_mode: string
          p_start?: string
          p_weekdays?: number[]
          p_weeks_of_month?: number[]
        }
        Returns: Json
      }
      preview_service_changes: {
        Args: {
          p_create_missing?: boolean
          p_from_date: string
          p_previous?: Json
          p_service_id: string
        }
        Returns: Json
      }
      preview_shift_series: {
        Args: {
          p_exclude_dates?: string[]
          p_from: string
          p_to: string
          p_weekdays: number[]
          p_weeks_of_month?: number[]
          p_works_on_holidays?: boolean
        }
        Returns: Json
      }
      rate_employee: {
        Args: {
          p_assignment_id: string
          p_comment?: string
          p_score: number
          p_supervision_id: string
        }
        Returns: {
          assignment_id: string
          comment: string | null
          created_at: string
          created_by: string | null
          id: string
          score: number
          supervision_id: string
          updated_at: string | null
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "ratings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      record_check_in: {
        Args: {
          p_accuracy?: number
          p_assignment_id: string
          p_geo_reason?: string
          p_lat?: number
          p_lng?: number
          p_outside_reason?: string
        }
        Returns: {
          accuracy_m: number | null
          assignment_id: string
          auto_closed: boolean
          created_at: string
          geo_override_at: string | null
          geo_override_by: string | null
          geo_override_reason: string | null
          geo_status: Database["public"]["Enums"]["geo_status"]
          geo_unvalidated_reason:
            | Database["public"]["Enums"]["geo_unvalidated_reason"]
            | null
          geofence_radius_m: number | null
          id: string
          kind: Database["public"]["Enums"]["attendance_kind"]
          latitude: number | null
          longitude: number | null
          outside_reason: string | null
          reason: string | null
          recorded_at: string
          recorded_by: string | null
          site_distance_m: number | null
          source: Database["public"]["Enums"]["attendance_source"]
          time_corrected_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "attendance_records"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      record_check_out: {
        Args: {
          p_accuracy?: number
          p_assignment_id: string
          p_geo_reason?: string
          p_lat?: number
          p_lng?: number
          p_outside_reason?: string
        }
        Returns: {
          accuracy_m: number | null
          assignment_id: string
          auto_closed: boolean
          created_at: string
          geo_override_at: string | null
          geo_override_by: string | null
          geo_override_reason: string | null
          geo_status: Database["public"]["Enums"]["geo_status"]
          geo_unvalidated_reason:
            | Database["public"]["Enums"]["geo_unvalidated_reason"]
            | null
          geofence_radius_m: number | null
          id: string
          kind: Database["public"]["Enums"]["attendance_kind"]
          latitude: number | null
          longitude: number | null
          outside_reason: string | null
          reason: string | null
          recorded_at: string
          recorded_by: string | null
          site_distance_m: number | null
          source: Database["public"]["Enums"]["attendance_source"]
          time_corrected_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "attendance_records"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      register_past_shift: {
        Args: {
          p_client_id: string
          p_date: string
          p_employee_ids?: string[]
          p_end: string
          p_notes?: string
          p_required_staff?: number
          p_requires_photos?: boolean
          p_service_id?: string
          p_show_in_print?: boolean
          p_site_id: string
          p_start: string
        }
        Returns: Json
      }
      register_stock_count: {
        Args: {
          p_counted_at: string
          p_lines: Json
          p_notes?: string
          p_reviewer_id?: string
          p_reviewer_name?: string
        }
        Returns: Json
      }
      register_stock_entry: {
        Args: {
          p_document_number?: string
          p_kind?: Database["public"]["Enums"]["stock_movement_kind"]
          p_lines: Json
          p_note?: string
          p_supplier?: string
        }
        Returns: Json
      }
      register_withdrawal: {
        Args: {
          p_lines: Json
          p_note?: string
          p_person_id?: string
          p_shift_id?: string
          p_shortage_report_id?: string
          p_site_id?: string
        }
        Returns: Json
      }
      reload_shift_tasks: {
        Args: { p_shift_id: string }
        Returns: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_required: boolean
          not_done_reason: string | null
          position: number
          shift_id: string
          status: Database["public"]["Enums"]["task_status"]
          status_changed_at: string | null
          status_changed_by: string | null
          title: string
          updated_at: string | null
          updated_by: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "shift_tasks"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      reload_template_shift_tasks: {
        Args: { p_client_id: string; p_site_id?: string }
        Returns: number
      }
      remove_announcement_image: {
        Args: { p_image_id: string }
        Returns: {
          announcement_id: string
          created_at: string
          created_by: string | null
          height: number
          id: string
          position: number
          size_bytes: number
          storage_path: string
          thumb_path: string | null
          width: number
        }
        SetofOptions: {
          from: "*"
          to: "announcement_images"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      remove_assignment: {
        Args: { p_assignment_id: string; p_reason: string }
        Returns: {
          created_at: string
          created_by: string | null
          employee_id: string
          end_time: string | null
          from_fixed: boolean
          id: string
          notes: string | null
          released_at: string | null
          released_by: string | null
          removed_at: string | null
          removed_by: string | null
          removed_reason: string | null
          shift_date: string
          shift_id: string
          start_time: string | null
          status: Database["public"]["Enums"]["assignment_status"]
          updated_at: string | null
          updated_by: string | null
          window: unknown
        }
        SetofOptions: {
          from: "*"
          to: "assignments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      remove_client_category: { Args: { p_id: string }; Returns: Json }
      remove_holiday_shifts: { Args: { p_date: string }; Returns: Json }
      remove_shift_media: {
        Args: { p_media_id: string }
        Returns: {
          assignment_id: string | null
          captured_at: string | null
          confirmed_at: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          duration_s: number | null
          expired_at: string | null
          height: number | null
          id: string
          keep: boolean
          kept_at: string | null
          kept_by: string | null
          kind: Database["public"]["Enums"]["media_kind"]
          removed_at: string | null
          removed_by: string | null
          shift_id: string
          size_bytes: number
          storage_path: string
          supervision_id: string | null
          thumb_path: string
          updated_at: string | null
          updated_by: string | null
          uploaded_by: string
          width: number | null
        }
        SetofOptions: {
          from: "*"
          to: "shift_media"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      remove_supervisor_priority: {
        Args: { p_priority_id: string }
        Returns: {
          client_id: string | null
          created_at: string
          created_by: string | null
          id: string
          removed_at: string | null
          removed_by: string | null
          site_id: string | null
          supervisor_id: string
        }
        SetofOptions: {
          from: "*"
          to: "supervisor_priorities"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reopen_attention: {
        Args: { p_id: string }
        Returns: {
          assignment_id: string | null
          dismissed_at: string
          dismissed_by: string
          id: string
          kind: string
          shift_id: string
        }
        SetofOptions: {
          from: "*"
          to: "attention_dismissals"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reopen_workday: {
        Args: { p_accuracy?: number; p_lat?: number; p_lng?: number }
        Returns: Json
      }
      reorder_client_categories: {
        Args: { p_ids: string[] }
        Returns: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          name: string
          sort_order: number
          updated_at: string | null
          updated_by: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "client_categories"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      report_supply_shortage: {
        Args: {
          p_comment?: string
          p_description?: string
          p_shift_id?: string
          p_site_id?: string
          p_supply_id?: string
        }
        Returns: {
          comment: string | null
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          reported_by: string
          resolution_note: string | null
          resolved_at: string | null
          resolved_by: string | null
          shift_id: string | null
          site_id: string | null
          status: Database["public"]["Enums"]["supply_shortage_status"]
          supply_id: string | null
          updated_at: string | null
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "supply_shortage_reports"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      resolve_supply_shortage: {
        Args: { p_note: string; p_report_id: string }
        Returns: {
          comment: string | null
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          reported_by: string
          resolution_note: string | null
          resolved_at: string | null
          resolved_by: string | null
          shift_id: string | null
          site_id: string | null
          status: Database["public"]["Enums"]["supply_shortage_status"]
          supply_id: string | null
          updated_at: string | null
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "supply_shortage_reports"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      resume_workday: {
        Args: { p_accuracy?: number; p_lat?: number; p_lng?: number }
        Returns: Json
      }
      revoke_location_consent: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      save_agenda_item: {
        Args: {
          p_border_color: number
          p_day: string
          p_fields: Json
          p_fill_color: number
          p_id: string
          p_kind: string
          p_month: string
          p_position: number
          p_slot: number
        }
        Returns: {
          address: string | null
          body: string | null
          border_color: number | null
          budget: number | null
          client_id: string | null
          client_name: string | null
          client_person: string | null
          copied_from: string | null
          created_at: string
          created_by: string | null
          day: string | null
          days_hours: string | null
          fill_before_resolved: number | null
          fill_color: number | null
          id: string
          kind: string
          month: string
          observation: string | null
          owner_id: string
          people: string | null
          place: string | null
          place_name: string | null
          position: number
          remind_from: string | null
          remind_to: string | null
          resolved: boolean
          resolved_at: string | null
          series_id: string | null
          slot: number | null
          status: string
          time_from: string | null
          time_text: string | null
          time_to: string | null
          updated_at: string
          updated_by: string | null
          work_type: string | null
        }
        SetofOptions: {
          from: "*"
          to: "agenda_items"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      save_agenda_staff_line: {
        Args: {
          p_body: string
          p_day: string
          p_employee_id: string
          p_id: string
          p_position: number
        }
        Returns: {
          body: string
          created_at: string
          created_by: string | null
          day: string
          employee_id: string
          id: string
          position: number
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "agenda_staff_lines"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      save_employee_calendar_note: {
        Args: {
          p_body: string
          p_color?: number
          p_date: string
          p_employee_id: string
          p_note_id: string
        }
        Returns: {
          body: string
          color: number | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          employee_id: string
          id: string
          note_date: string
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "employee_calendar_notes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      save_employee_leave: {
        Args: {
          p_employee_id: string
          p_ends_on: string
          p_leave_id: string
          p_preview?: boolean
          p_reason: string
          p_starts_on: string
        }
        Returns: Json
      }
      save_employee_week_board: {
        Args: { p_blocks: Json; p_employee_id: string }
        Returns: Json
      }
      service_delete_preview: { Args: { p_service_id: string }; Returns: Json }
      service_overlaps: {
        Args: {
          p_end: string
          p_except_id?: string
          p_site_id: string
          p_start: string
          p_weekdays: number[]
        }
        Returns: {
          client_id: string
          common_weekdays: number[]
          end_time: string
          open_ended: boolean
          required_staff: number
          service_id: string
          service_name: string
          site_id: string
          start_time: string
          valid_from: string
          valid_to: string
          weekdays: number[]
          weeks_of_month: number[]
        }[]
      }
      set_absence_certificate: {
        Args: { p_assignment_id: string; p_has_certificate: boolean }
        Returns: {
          assignment_id: string
          created_at: string
          estimated_arrival_at: string | null
          has_certificate: boolean | null
          id: string
          kind: Database["public"]["Enums"]["notice_kind"]
          minutes_late: number | null
          reason_code: Database["public"]["Enums"]["absence_reason"] | null
          reason_text: string | null
          reported_by: string | null
          source: Database["public"]["Enums"]["attendance_source"]
          updated_at: string | null
          updated_by: string | null
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "attendance_notices"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_admin_capability: {
        Args: {
          p_capability: Database["public"]["Enums"]["admin_capability"]
          p_enabled: boolean
          p_profile_id: string
        }
        Returns: {
          capability: Database["public"]["Enums"]["admin_capability"]
          enabled: boolean
          profile_id: string
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "admin_capabilities"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_agenda_employee_color: {
        Args: { p_border: number; p_employee_id: string; p_fill: number }
        Returns: {
          border_color: number | null
          employee_id: string
          fill_color: number | null
          fixed_line: string | null
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "agenda_employee_colors"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_agenda_employee_fixed_line: {
        Args: { p_employee_id: string; p_text: string }
        Returns: {
          border_color: number | null
          employee_id: string
          fill_color: number | null
          fixed_line: string | null
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "agenda_employee_colors"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_agenda_item_resolved: {
        Args: { p_id: string; p_resolved: boolean }
        Returns: {
          address: string | null
          body: string | null
          border_color: number | null
          budget: number | null
          client_id: string | null
          client_name: string | null
          client_person: string | null
          copied_from: string | null
          created_at: string
          created_by: string | null
          day: string | null
          days_hours: string | null
          fill_before_resolved: number | null
          fill_color: number | null
          id: string
          kind: string
          month: string
          observation: string | null
          owner_id: string
          people: string | null
          place: string | null
          place_name: string | null
          position: number
          remind_from: string | null
          remind_to: string | null
          resolved: boolean
          resolved_at: string | null
          series_id: string | null
          slot: number | null
          status: string
          time_from: string | null
          time_text: string | null
          time_to: string | null
          updated_at: string
          updated_by: string | null
          work_type: string | null
        }
        SetofOptions: {
          from: "*"
          to: "agenda_items"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_agenda_item_status: {
        Args: { p_id: string; p_status: string }
        Returns: {
          address: string | null
          body: string | null
          border_color: number | null
          budget: number | null
          client_id: string | null
          client_name: string | null
          client_person: string | null
          copied_from: string | null
          created_at: string
          created_by: string | null
          day: string | null
          days_hours: string | null
          fill_before_resolved: number | null
          fill_color: number | null
          id: string
          kind: string
          month: string
          observation: string | null
          owner_id: string
          people: string | null
          place: string | null
          place_name: string | null
          position: number
          remind_from: string | null
          remind_to: string | null
          resolved: boolean
          resolved_at: string | null
          series_id: string | null
          slot: number | null
          status: string
          time_from: string | null
          time_text: string | null
          time_to: string | null
          updated_at: string
          updated_by: string | null
          work_type: string | null
        }
        SetofOptions: {
          from: "*"
          to: "agenda_items"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_assignment_notes: {
        Args: { p_assignment_id: string; p_notes: string }
        Returns: {
          created_at: string
          created_by: string | null
          employee_id: string
          end_time: string | null
          from_fixed: boolean
          id: string
          notes: string | null
          released_at: string | null
          released_by: string | null
          removed_at: string | null
          removed_by: string | null
          removed_reason: string | null
          shift_date: string
          shift_id: string
          start_time: string | null
          status: Database["public"]["Enums"]["assignment_status"]
          updated_at: string | null
          updated_by: string | null
          window: unknown
        }
        SetofOptions: {
          from: "*"
          to: "assignments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_client_bank_details: {
        Args: {
          p_alias?: string
          p_bank_name?: string
          p_cbu?: string
          p_client_id: string
        }
        Returns: {
          alias: string | null
          bank_name: string | null
          cbu: string | null
          client_id: string
          created_at: string
          created_by: string | null
          updated_at: string | null
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "client_bank_details"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_employee_bank_details: {
        Args: {
          p_alias?: string
          p_bank_name?: string
          p_cbu?: string
          p_profile_id: string
        }
        Returns: {
          alias: string | null
          bank_name: string | null
          cbu: string | null
          created_at: string
          created_by: string | null
          profile_id: string
          updated_at: string | null
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "employee_bank_details"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_geofence_radius: {
        Args: { p_radius: number }
        Returns: {
          geofence_max_accuracy_m: number
          geofence_radius_m: number
          id: number
          location_consent_text: string | null
          location_consent_updated_at: string | null
          logo_path: string | null
          name: string | null
          photo_retention_days: number
          support_phone: string | null
          updated_at: string
          updated_by: string | null
          video_retention_days: number
        }
        SetofOptions: {
          from: "*"
          to: "company_settings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_media_retention: {
        Args: { p_photo_days?: number; p_video_days?: number }
        Returns: {
          geofence_max_accuracy_m: number
          geofence_radius_m: number
          id: number
          location_consent_text: string | null
          location_consent_updated_at: string | null
          logo_path: string | null
          name: string | null
          photo_retention_days: number
          support_phone: string | null
          updated_at: string
          updated_by: string | null
          video_retention_days: number
        }
        SetofOptions: {
          from: "*"
          to: "company_settings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_my_high_contrast: { Args: { p_enabled: boolean }; Returns: undefined }
      set_service_fixed_employees: {
        Args: { p_employee_ids: string[]; p_service_id: string }
        Returns: Json
      }
      set_shift_media_keep: {
        Args: { p_keep: boolean; p_media_id: string }
        Returns: {
          assignment_id: string | null
          captured_at: string | null
          confirmed_at: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          duration_s: number | null
          expired_at: string | null
          height: number | null
          id: string
          keep: boolean
          kept_at: string | null
          kept_by: string | null
          kind: Database["public"]["Enums"]["media_kind"]
          removed_at: string | null
          removed_by: string | null
          shift_id: string
          size_bytes: number
          storage_path: string
          supervision_id: string | null
          thumb_path: string
          updated_at: string | null
          updated_by: string | null
          uploaded_by: string
          width: number | null
        }
        SetofOptions: {
          from: "*"
          to: "shift_media"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_shift_media_keep_many: {
        Args: { p_ids: string[]; p_keep: boolean }
        Returns: number
      }
      set_supervisor_priority: {
        Args: {
          p_client_id?: string
          p_site_id?: string
          p_supervisor_id: string
        }
        Returns: {
          client_id: string | null
          created_at: string
          created_by: string | null
          id: string
          removed_at: string | null
          removed_by: string | null
          site_id: string | null
          supervisor_id: string
        }
        SetofOptions: {
          from: "*"
          to: "supervisor_priorities"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_supply_active: {
        Args: { p_active: boolean; p_supply_id: string }
        Returns: {
          active: boolean
          category_id: string
          code: string
          cost_price: number
          created_at: string
          created_by: string | null
          id: string
          image_path: string | null
          min_qty: number | null
          name: string
          notes: string | null
          presentation: string | null
          sale_price: number
          stock_qty: number
          updated_at: string | null
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "supplies"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_supply_prices: {
        Args: {
          p_cost_price: number
          p_sale_price: number
          p_supply_id: string
        }
        Returns: {
          active: boolean
          category_id: string
          code: string
          cost_price: number
          created_at: string
          created_by: string | null
          id: string
          image_path: string | null
          min_qty: number | null
          name: string
          notes: string | null
          presentation: string | null
          sale_price: number
          stock_qty: number
          updated_at: string | null
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "supplies"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_user_roles: {
        Args: {
          p_profile_id: string
          p_roles: Database["public"]["Enums"]["app_role"][]
        }
        Returns: Database["public"]["Enums"]["app_role"][]
      }
      share_agenda_item: {
        Args: { p_id: string; p_profile_ids: string[] }
        Returns: {
          address: string | null
          body: string | null
          border_color: number | null
          budget: number | null
          client_id: string | null
          client_name: string | null
          client_person: string | null
          copied_from: string | null
          created_at: string
          created_by: string | null
          day: string | null
          days_hours: string | null
          fill_before_resolved: number | null
          fill_color: number | null
          id: string
          kind: string
          month: string
          observation: string | null
          owner_id: string
          people: string | null
          place: string | null
          place_name: string | null
          position: number
          remind_from: string | null
          remind_to: string | null
          resolved: boolean
          resolved_at: string | null
          series_id: string | null
          slot: number | null
          status: string
          time_from: string | null
          time_text: string | null
          time_to: string | null
          updated_at: string
          updated_by: string | null
          work_type: string | null
        }
        SetofOptions: {
          from: "*"
          to: "agenda_items"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      shift_overlaps_in_site: {
        Args: {
          p_date: string
          p_end: string
          p_except_id?: string
          p_site_id: string
          p_start: string
        }
        Returns: {
          assigned_count: number
          client_id: string
          end_time: string
          generated: boolean
          open_ended: boolean
          required_staff: number
          service_id: string
          service_name: string
          shift_date: string
          shift_id: string
          start_time: string
          status: Database["public"]["Enums"]["shift_status"]
        }[]
      }
      start_workday: {
        Args: { p_accuracy?: number; p_lat?: number; p_lng?: number }
        Returns: Json
      }
      storage_usage: { Args: Record<PropertyKey, never>; Returns: Json }
      supervision_check_in: {
        Args: {
          p_accuracy?: number
          p_lat?: number
          p_lng?: number
          p_outside_reason?: string
          p_supervision_id: string
        }
        Returns: {
          accuracy_m: number | null
          created_at: string
          geo_override_at: string | null
          geo_override_by: string | null
          geo_override_reason: string | null
          geo_status: Database["public"]["Enums"]["geo_status"]
          geo_unvalidated_reason:
            | Database["public"]["Enums"]["geo_unvalidated_reason"]
            | null
          geofence_radius_m: number | null
          id: string
          kind: Database["public"]["Enums"]["attendance_kind"]
          latitude: number | null
          longitude: number | null
          outside_reason: string | null
          recorded_at: string
          site_distance_m: number | null
          supervision_id: string
        }
        SetofOptions: {
          from: "*"
          to: "supervision_attendance"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      supervision_check_out: {
        Args: {
          p_accuracy?: number
          p_lat?: number
          p_lng?: number
          p_outside_reason?: string
          p_supervision_id: string
        }
        Returns: {
          accuracy_m: number | null
          created_at: string
          geo_override_at: string | null
          geo_override_by: string | null
          geo_override_reason: string | null
          geo_status: Database["public"]["Enums"]["geo_status"]
          geo_unvalidated_reason:
            | Database["public"]["Enums"]["geo_unvalidated_reason"]
            | null
          geofence_radius_m: number | null
          id: string
          kind: Database["public"]["Enums"]["attendance_kind"]
          latitude: number | null
          longitude: number | null
          outside_reason: string | null
          recorded_at: string
          site_distance_m: number | null
          supervision_id: string
        }
        SetofOptions: {
          from: "*"
          to: "supervision_attendance"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      take_supervision: {
        Args: {
          p_accuracy?: number
          p_geo_reason?: string
          p_lat?: number
          p_lng?: number
          p_outside_reason?: string
          p_shift_id: string
        }
        Returns: Json
      }
      unshare_agenda_item: {
        Args: { p_id: string; p_profile_id: string }
        Returns: {
          address: string | null
          body: string | null
          border_color: number | null
          budget: number | null
          client_id: string | null
          client_name: string | null
          client_person: string | null
          copied_from: string | null
          created_at: string
          created_by: string | null
          day: string | null
          days_hours: string | null
          fill_before_resolved: number | null
          fill_color: number | null
          id: string
          kind: string
          month: string
          observation: string | null
          owner_id: string
          people: string | null
          place: string | null
          place_name: string | null
          position: number
          remind_from: string | null
          remind_to: string | null
          resolved: boolean
          resolved_at: string | null
          series_id: string | null
          slot: number | null
          status: string
          time_from: string | null
          time_text: string | null
          time_to: string | null
          updated_at: string
          updated_by: string | null
          work_type: string | null
        }
        SetofOptions: {
          from: "*"
          to: "agenda_items"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_agenda_series_from: {
        Args: {
          p_border_color?: number
          p_fields: Json
          p_fill_color?: number
          p_item_id: string
        }
        Returns: Json
      }
      update_announcement: {
        Args: {
          p_audience: Database["public"]["Enums"]["announcement_audience"]
          p_body: string
          p_id: string
          p_recipient_ids?: string[]
          p_title: string
          p_video_id?: string
          p_visible_until?: string
        }
        Returns: {
          archived_at: string | null
          archived_by: string | null
          audience: Database["public"]["Enums"]["announcement_audience"]
          body: string
          content_updated_at: string
          created_at: string
          created_by: string | null
          id: string
          title: string
          updated_at: string | null
          updated_by: string | null
          video_id: string | null
          visible_until: string | null
        }
        SetofOptions: {
          from: "*"
          to: "announcements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_assignment_time: {
        Args: { p_assignment_id: string; p_end?: string; p_start?: string }
        Returns: {
          created_at: string
          created_by: string | null
          employee_id: string
          end_time: string | null
          from_fixed: boolean
          id: string
          notes: string | null
          released_at: string | null
          released_by: string | null
          removed_at: string | null
          removed_by: string | null
          removed_reason: string | null
          shift_date: string
          shift_id: string
          start_time: string | null
          status: Database["public"]["Enums"]["assignment_status"]
          updated_at: string | null
          updated_by: string | null
          window: unknown
        }
        SetofOptions: {
          from: "*"
          to: "assignments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_person_name: {
        Args: {
          p_first_name: string
          p_last_name: string
          p_profile_id: string
        }
        Returns: {
          avatar_path: string | null
          contact_email: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          first_name: string
          high_contrast: boolean
          id: string
          is_active: boolean
          last_name: string
          last_seen_changes_at: string | null
          location_consent_at: string | null
          phone: string | null
          updated_at: string | null
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_shift_details: {
        Args: {
          p_notes?: string
          p_required_staff: number
          p_requires_photos?: boolean
          p_shift_id: string
          p_show_in_print?: boolean
        }
        Returns: {
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          checklist_template_id: string | null
          client_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          end_time: string
          ends_at: string | null
          generated: boolean
          id: string
          notes: string | null
          open_ended: boolean
          required_staff: number
          requires_photos: boolean
          series_id: string | null
          service_id: string | null
          shift_date: string
          site_id: string
          start_time: string
          starts_at: string | null
          status: Database["public"]["Enums"]["shift_status"]
          updated_at: string | null
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "shifts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_shift_time: {
        Args: {
          p_date?: string
          p_end: string
          p_open_ended?: boolean
          p_shift_id: string
          p_start: string
        }
        Returns: {
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          checklist_template_id: string | null
          client_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          end_time: string
          ends_at: string | null
          generated: boolean
          id: string
          notes: string | null
          open_ended: boolean
          required_staff: number
          requires_photos: boolean
          series_id: string | null
          service_id: string | null
          shift_date: string
          site_id: string
          start_time: string
          starts_at: string | null
          status: Database["public"]["Enums"]["shift_status"]
          updated_at: string | null
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "shifts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_task_status: {
        Args: {
          p_reason?: string
          p_status: Database["public"]["Enums"]["task_status"]
          p_task_id: string
        }
        Returns: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_required: boolean
          not_done_reason: string | null
          position: number
          shift_id: string
          status: Database["public"]["Enums"]["task_status"]
          status_changed_at: string | null
          status_changed_by: string | null
          title: string
          updated_at: string | null
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "shift_tasks"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      upsert_client_category: {
        Args: { p_id?: string; p_name: string; p_sort_order?: number }
        Returns: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          name: string
          sort_order: number
          updated_at: string | null
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "client_categories"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      upsert_holiday: {
        Args: { p_date: string; p_name: string }
        Returns: Json
      }
      upsert_supply: {
        Args: {
          p_category_id: string
          p_code: string
          p_cost_price?: number
          p_id?: string
          p_image_path?: string
          p_min_qty?: number
          p_name: string
          p_notes?: string
          p_presentation?: string
          p_sale_price?: number
        }
        Returns: {
          active: boolean
          category_id: string
          code: string
          cost_price: number
          created_at: string
          created_by: string | null
          id: string
          image_path: string | null
          min_qty: number | null
          name: string
          notes: string | null
          presentation: string | null
          sale_price: number
          stock_qty: number
          updated_at: string | null
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "supplies"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      upsert_supply_category: {
        Args: {
          p_active?: boolean
          p_id?: string
          p_name: string
          p_sort_order?: number
        }
        Returns: {
          active: boolean
          created_at: string
          created_by: string | null
          id: string
          name: string
          sort_order: number
          updated_at: string | null
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "supply_categories"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      void_stock_movement: {
        Args: { p_movement_id: string; p_reason: string }
        Returns: Json
      }
    }
    Enums: {
      absence_reason:
        | "illness"
        | "personal"
        | "procedure"
        | "transport"
        | "other"
      admin_capability:
        | "manage_users"
        | "cancel_shifts"
        | "edit_ratings"
        | "edit_checklists"
        | "manage_attendance"
        | "generate_shifts"
        | "manage_supervisions"
        | "manage_stock"
      announcement_audience: "employees" | "supervisors" | "all" | "custom"
      app_role: "owner" | "admin" | "supervisor" | "employee"
      assignment_status:
        | "expected"
        | "delay_notified"
        | "absence_notified"
        | "present"
        | "finished"
      attendance_correction_kind: "time" | "geo"
      attendance_kind: "check_in" | "check_out"
      attendance_source: "employee_app" | "admin"
      client_status: "active" | "suspended" | "closed"
      credential_source:
        | "created"
        | "admin_reset"
        | "self_change"
        | "recovery"
        | "initial_delivery"
      employee_status: "active" | "terminated"
      geo_status: "valid" | "outside" | "unvalidated"
      geo_unvalidated_reason:
        | "no_location"
        | "site_without_coords"
        | "admin_record"
        | "low_accuracy"
        | "permission_denied"
        | "position_unavailable"
        | "timeout"
      media_kind: "photo" | "video"
      notice_kind: "delay" | "absence" | "on_the_way"
      security_event_type:
        | "sign_in"
        | "sign_in_failed"
        | "user_created"
        | "user_deactivated"
        | "user_reactivated"
        | "password_reset_by_admin"
        | "sessions_revoked"
        | "roles_changed"
        | "capabilities_changed"
        | "email_changed"
        | "admin_action_rejected"
        | "name_changed"
        | "service_deleted"
        | "attendance_time_corrected"
        | "geo_validation_overridden"
        | "geofence_radius_changed"
        | "media_deleted"
        | "workday_corrected"
        | "workday_auto_closed"
        | "stock_movement_voided"
        | "supply_price_changed"
        | "credentials_viewed"
        | "password_changed_by_user"
        | "record_deleted"
        | "assignment_corrected"
      service_status: "active" | "paused" | "ended"
      shift_status:
        | "scheduled"
        | "assigned"
        | "in_progress"
        | "completed"
        | "cancelled"
      site_status: "active" | "inactive"
      stock_adjustment_reason:
        | "count"
        | "breakage"
        | "expired"
        | "data_error"
        | "other"
      stock_movement_kind:
        | "entry"
        | "return"
        | "withdrawal"
        | "adjustment"
        | "count"
        | "reversal"
      supervision_status:
        | "assigned"
        | "in_progress"
        | "completed"
        | "not_done"
        | "cancelled"
      supply_shortage_status: "open" | "resolved"
      task_status: "pending" | "in_progress" | "done" | "not_done"
      workday_event_kind:
        | "start"
        | "pause"
        | "resume"
        | "end"
        | "reopen"
        | "supervision_start"
        | "supervision_end"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      absence_reason: [
        "illness",
        "personal",
        "procedure",
        "transport",
        "other",
      ],
      admin_capability: [
        "manage_users",
        "cancel_shifts",
        "edit_ratings",
        "edit_checklists",
        "manage_attendance",
        "generate_shifts",
        "manage_supervisions",
        "manage_stock",
      ],
      announcement_audience: ["employees", "supervisors", "all", "custom"],
      app_role: ["owner", "admin", "supervisor", "employee"],
      assignment_status: [
        "expected",
        "delay_notified",
        "absence_notified",
        "present",
        "finished",
      ],
      attendance_correction_kind: ["time", "geo"],
      attendance_kind: ["check_in", "check_out"],
      attendance_source: ["employee_app", "admin"],
      client_status: ["active", "suspended", "closed"],
      credential_source: [
        "created",
        "admin_reset",
        "self_change",
        "recovery",
        "initial_delivery",
      ],
      employee_status: ["active", "terminated"],
      geo_status: ["valid", "outside", "unvalidated"],
      geo_unvalidated_reason: [
        "no_location",
        "site_without_coords",
        "admin_record",
        "low_accuracy",
        "permission_denied",
        "position_unavailable",
        "timeout",
      ],
      media_kind: ["photo", "video"],
      notice_kind: ["delay", "absence", "on_the_way"],
      security_event_type: [
        "sign_in",
        "sign_in_failed",
        "user_created",
        "user_deactivated",
        "user_reactivated",
        "password_reset_by_admin",
        "sessions_revoked",
        "roles_changed",
        "capabilities_changed",
        "email_changed",
        "admin_action_rejected",
        "name_changed",
        "service_deleted",
        "attendance_time_corrected",
        "geo_validation_overridden",
        "geofence_radius_changed",
        "media_deleted",
        "workday_corrected",
        "workday_auto_closed",
        "stock_movement_voided",
        "supply_price_changed",
        "credentials_viewed",
        "password_changed_by_user",
        "record_deleted",
        "assignment_corrected",
      ],
      service_status: ["active", "paused", "ended"],
      shift_status: [
        "scheduled",
        "assigned",
        "in_progress",
        "completed",
        "cancelled",
      ],
      site_status: ["active", "inactive"],
      stock_adjustment_reason: [
        "count",
        "breakage",
        "expired",
        "data_error",
        "other",
      ],
      stock_movement_kind: [
        "entry",
        "return",
        "withdrawal",
        "adjustment",
        "count",
        "reversal",
      ],
      supervision_status: [
        "assigned",
        "in_progress",
        "completed",
        "not_done",
        "cancelled",
      ],
      supply_shortage_status: ["open", "resolved"],
      task_status: ["pending", "in_progress", "done", "not_done"],
      workday_event_kind: [
        "start",
        "pause",
        "resume",
        "end",
        "reopen",
        "supervision_start",
        "supervision_end",
      ],
    },
  },
} as const
