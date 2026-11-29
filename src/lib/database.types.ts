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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      assignments: {
        Row: {
          created_at: string
          ended_on: string | null
          id: string
          kind: Database["public"]["Enums"]["assignment_kind"]
          person_id: string
          position_id: string
          started_on: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          ended_on?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["assignment_kind"]
          person_id: string
          position_id: string
          started_on?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          ended_on?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["assignment_kind"]
          person_id?: string
          position_id?: string
          started_on?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignments_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          about: string | null
          created_at: string
          created_by: string | null
          field: string | null
          id: string
          logo_url: string | null
          name: string
          updated_at: string
          website: string | null
        }
        Insert: {
          about?: string | null
          created_at?: string
          created_by?: string | null
          field?: string | null
          id?: string
          logo_url?: string | null
          name: string
          updated_at?: string
          website?: string | null
        }
        Update: {
          about?: string | null
          created_at?: string
          created_by?: string | null
          field?: string | null
          id?: string
          logo_url?: string | null
          name?: string
          updated_at?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "companies_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      company_contacts: {
        Row: {
          company_id: string
          created_at: string
          email: string | null
          id: string
          is_primary: boolean
          name: string
          notes: string | null
          phone: string | null
          title: string | null
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          email?: string | null
          id?: string
          is_primary?: boolean
          name: string
          notes?: string | null
          phone?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          email?: string | null
          id?: string
          is_primary?: boolean
          name?: string
          notes?: string | null
          phone?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_contacts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_owners: {
        Row: {
          company_id: string
          created_at: string
          id: string
          person_id: string
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          person_id: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          person_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_owners_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_owners_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      company_profiles: {
        Row: {
          company_id: string
          created_at: string
          drive_folder_url: string | null
          next_follow_up_on: string | null
          notes: string | null
          status: Database["public"]["Enums"]["company_status"]
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          drive_folder_url?: string | null
          next_follow_up_on?: string | null
          notes?: string | null
          status?: Database["public"]["Enums"]["company_status"]
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          drive_folder_url?: string | null
          next_follow_up_on?: string | null
          notes?: string | null
          status?: Database["public"]["Enums"]["company_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_profiles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_items: {
        Row: {
          contract_id: string
          created_at: string
          id: string
          inventory_item_id: string | null
          name: string
          notes: string | null
          quantity: number
          total_eur: number | null
          unit_price_eur: number
          updated_at: string
        }
        Insert: {
          contract_id: string
          created_at?: string
          id?: string
          inventory_item_id?: string | null
          name: string
          notes?: string | null
          quantity?: number
          total_eur?: number | null
          unit_price_eur?: number
          updated_at?: string
        }
        Update: {
          contract_id?: string
          created_at?: string
          id?: string
          inventory_item_id?: string | null
          name?: string
          notes?: string | null
          quantity?: number
          total_eur?: number | null
          unit_price_eur?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contract_items_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_items_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
        ]
      }
      contracts: {
        Row: {
          cash_value_eur: number
          company_id: string
          created_at: string
          drive_url: string | null
          end_on: string | null
          id: string
          in_kind_value_eur: number
          notes: string | null
          season_start_year: number
          start_on: string | null
          status: Database["public"]["Enums"]["contract_status"]
          tier: Database["public"]["Enums"]["partner_tier"]
          updated_at: string
        }
        Insert: {
          cash_value_eur?: number
          company_id: string
          created_at?: string
          drive_url?: string | null
          end_on?: string | null
          id?: string
          in_kind_value_eur?: number
          notes?: string | null
          season_start_year: number
          start_on?: string | null
          status?: Database["public"]["Enums"]["contract_status"]
          tier: Database["public"]["Enums"]["partner_tier"]
          updated_at?: string
        }
        Update: {
          cash_value_eur?: number
          company_id?: string
          created_at?: string
          drive_url?: string | null
          end_on?: string | null
          id?: string
          in_kind_value_eur?: number
          notes?: string | null
          season_start_year?: number
          start_on?: string | null
          status?: Database["public"]["Enums"]["contract_status"]
          tier?: Database["public"]["Enums"]["partner_tier"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contracts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      interactions: {
        Row: {
          company_id: string
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["interaction_kind"]
          occurred_on: string
          person_id: string | null
          summary: string
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["interaction_kind"]
          occurred_on?: string
          person_id?: string | null
          summary: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["interaction_kind"]
          occurred_on?: string
          person_id?: string | null
          summary?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "interactions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interactions_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_items: {
        Row: {
          category: string | null
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          link_url: string | null
          location: string | null
          min_quantity: number | null
          name: string
          part_request_id: string | null
          quantity: number
          unit_id: string | null
          uom: string
          updated_at: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          link_url?: string | null
          location?: string | null
          min_quantity?: number | null
          name: string
          part_request_id?: string | null
          quantity?: number
          unit_id?: string | null
          uom?: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          link_url?: string | null
          location?: string | null
          min_quantity?: number | null
          name?: string
          part_request_id?: string | null
          quantity?: number
          unit_id?: string | null
          uom?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_items_part_request_id_fkey"
            columns: ["part_request_id"]
            isOneToOne: false
            referencedRelation: "part_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_items_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_movements: {
        Row: {
          created_at: string
          delta: number
          id: string
          item_id: string
          note: string | null
          person_id: string | null
          reason: Database["public"]["Enums"]["inventory_reason"]
          task_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          delta: number
          id?: string
          item_id: string
          note?: string | null
          person_id?: string | null
          reason: Database["public"]["Enums"]["inventory_reason"]
          task_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          delta?: number
          id?: string
          item_id?: string
          note?: string | null
          person_id?: string | null
          reason?: Database["public"]["Enums"]["inventory_reason"]
          task_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_movements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      milestones: {
        Row: {
          created_at: string
          description: string | null
          due_date: string | null
          id: string
          owner_id: string | null
          start_date: string | null
          status: Database["public"]["Enums"]["milestone_status"]
          title: string
          unit_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          owner_id?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["milestone_status"]
          title: string
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          owner_id?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["milestone_status"]
          title?: string
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "milestones_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "milestones_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          created_at: string
          id: string
          in_app_enabled: boolean
          person_id: string
          push_enabled: boolean
          type: Database["public"]["Enums"]["notification_type"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          in_app_enabled?: boolean
          person_id?: string
          push_enabled?: boolean
          type: Database["public"]["Enums"]["notification_type"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          in_app_enabled?: boolean
          person_id?: string
          push_enabled?: boolean
          type?: Database["public"]["Enums"]["notification_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_preferences_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          person_id: string
          pushed_at: string | null
          read_at: string | null
          title: string
          type: Database["public"]["Enums"]["notification_type"]
          updated_at: string
          url: string | null
        }
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          person_id: string
          pushed_at?: string | null
          read_at?: string | null
          title: string
          type: Database["public"]["Enums"]["notification_type"]
          updated_at?: string
          url?: string | null
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          person_id?: string
          pushed_at?: string | null
          read_at?: string | null
          title?: string
          type?: Database["public"]["Enums"]["notification_type"]
          updated_at?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      obligations: {
        Row: {
          contract_id: string
          created_at: string
          description: string | null
          done_at: string | null
          due_on: string | null
          id: string
          responsible_id: string | null
          status: Database["public"]["Enums"]["obligation_status"]
          title: string
          updated_at: string
        }
        Insert: {
          contract_id: string
          created_at?: string
          description?: string | null
          done_at?: string | null
          due_on?: string | null
          id?: string
          responsible_id?: string | null
          status?: Database["public"]["Enums"]["obligation_status"]
          title: string
          updated_at?: string
        }
        Update: {
          contract_id?: string
          created_at?: string
          description?: string | null
          done_at?: string | null
          due_on?: string | null
          id?: string
          responsible_id?: string | null
          status?: Database["public"]["Enums"]["obligation_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "obligations_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obligations_responsible_id_fkey"
            columns: ["responsible_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      onboarding_checklist_items: {
        Row: {
          checklist_id: string
          created_at: string
          description: string | null
          done_at: string | null
          done_by: string | null
          id: string
          link_url: string | null
          sort_order: number
          template_item_id: string | null
          title: string
          updated_at: string
        }
        Insert: {
          checklist_id: string
          created_at?: string
          description?: string | null
          done_at?: string | null
          done_by?: string | null
          id?: string
          link_url?: string | null
          sort_order?: number
          template_item_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          checklist_id?: string
          created_at?: string
          description?: string | null
          done_at?: string | null
          done_by?: string | null
          id?: string
          link_url?: string | null
          sort_order?: number
          template_item_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "onboarding_checklist_items_checklist_id_fkey"
            columns: ["checklist_id"]
            isOneToOne: false
            referencedRelation: "onboarding_checklists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "onboarding_checklist_items_done_by_fkey"
            columns: ["done_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "onboarding_checklist_items_template_item_id_fkey"
            columns: ["template_item_id"]
            isOneToOne: false
            referencedRelation: "onboarding_template_items"
            referencedColumns: ["id"]
          },
        ]
      }
      onboarding_checklists: {
        Row: {
          assigned_by: string | null
          completed_at: string | null
          created_at: string
          id: string
          person_id: string
          template_id: string | null
          title: string
          updated_at: string
        }
        Insert: {
          assigned_by?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          person_id: string
          template_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          assigned_by?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          person_id?: string
          template_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "onboarding_checklists_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "onboarding_checklists_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "onboarding_checklists_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "onboarding_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      onboarding_template_items: {
        Row: {
          created_at: string
          description: string | null
          id: string
          link_url: string | null
          sort_order: number
          template_id: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          link_url?: string | null
          sort_order?: number
          template_id: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          link_url?: string | null
          sort_order?: number
          template_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "onboarding_template_items_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "onboarding_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      onboarding_templates: {
        Row: {
          created_at: string
          description: string | null
          id: string
          position_id: string | null
          title: string
          unit_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          position_id?: string | null
          title: string
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          position_id?: string | null
          title?: string
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "onboarding_templates_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "onboarding_templates_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      part_links: {
        Row: {
          created_at: string
          id: string
          mime_type: string | null
          part_request_id: string
          title: string | null
          updated_at: string
          url: string
        }
        Insert: {
          created_at?: string
          id?: string
          mime_type?: string | null
          part_request_id: string
          title?: string | null
          updated_at?: string
          url: string
        }
        Update: {
          created_at?: string
          id?: string
          mime_type?: string | null
          part_request_id?: string
          title?: string | null
          updated_at?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "part_links_part_request_id_fkey"
            columns: ["part_request_id"]
            isOneToOne: false
            referencedRelation: "part_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      part_requests: {
        Row: {
          actual_total_eur: number | null
          actual_unit_price_eur: number | null
          company_id: string | null
          created_at: string
          description: string | null
          estimated_total_eur: number | null
          estimated_unit_price_eur: number | null
          expected_on: string | null
          handler_id: string | null
          id: string
          name: string
          needed_by: string | null
          paid_total_eur: number | null
          paid_unit_price_eur: number | null
          partner_value_eur: number | null
          quantity: number
          requested_by: string | null
          sourcing_method: Database["public"]["Enums"]["sourcing_method"]
          status: Database["public"]["Enums"]["part_status"]
          unit_id: string
          updated_at: string
        }
        Insert: {
          actual_total_eur?: number | null
          actual_unit_price_eur?: number | null
          company_id?: string | null
          created_at?: string
          description?: string | null
          estimated_total_eur?: number | null
          estimated_unit_price_eur?: number | null
          expected_on?: string | null
          handler_id?: string | null
          id?: string
          name: string
          needed_by?: string | null
          paid_total_eur?: number | null
          paid_unit_price_eur?: number | null
          partner_value_eur?: number | null
          quantity?: number
          requested_by?: string | null
          sourcing_method?: Database["public"]["Enums"]["sourcing_method"]
          status?: Database["public"]["Enums"]["part_status"]
          unit_id: string
          updated_at?: string
        }
        Update: {
          actual_total_eur?: number | null
          actual_unit_price_eur?: number | null
          company_id?: string | null
          created_at?: string
          description?: string | null
          estimated_total_eur?: number | null
          estimated_unit_price_eur?: number | null
          expected_on?: string | null
          handler_id?: string | null
          id?: string
          name?: string
          needed_by?: string | null
          paid_total_eur?: number | null
          paid_unit_price_eur?: number | null
          partner_value_eur?: number | null
          quantity?: number
          requested_by?: string | null
          sourcing_method?: Database["public"]["Enums"]["sourcing_method"]
          status?: Database["public"]["Enums"]["part_status"]
          unit_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "part_requests_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "part_requests_handler_id_fkey"
            columns: ["handler_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "part_requests_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "part_requests_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      part_suppliers: {
        Row: {
          added_by: string | null
          company_id: string
          created_at: string
          id: string
          note: string | null
          part_request_id: string
          quoted_unit_price_eur: number | null
          updated_at: string
        }
        Insert: {
          added_by?: string | null
          company_id: string
          created_at?: string
          id?: string
          note?: string | null
          part_request_id: string
          quoted_unit_price_eur?: number | null
          updated_at?: string
        }
        Update: {
          added_by?: string | null
          company_id?: string
          created_at?: string
          id?: string
          note?: string | null
          part_request_id?: string
          quoted_unit_price_eur?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "part_suppliers_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "part_suppliers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "part_suppliers_part_request_id_fkey"
            columns: ["part_request_id"]
            isOneToOne: false
            referencedRelation: "part_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      people: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          display_name: string | null
          email: string
          full_name: string
          id: string
          joined_on: string | null
          removed_at: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string | null
          email: string
          full_name: string
          id?: string
          joined_on?: string | null
          removed_at?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string | null
          email?: string
          full_name?: string
          id?: string
          joined_on?: string | null
          removed_at?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      person_contact_fields: {
        Row: {
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["contact_field_kind"]
          label: string | null
          person_id: string
          updated_at: string
          value: string
          visibility: Database["public"]["Enums"]["contact_visibility"]
        }
        Insert: {
          created_at?: string
          id?: string
          kind: Database["public"]["Enums"]["contact_field_kind"]
          label?: string | null
          person_id: string
          updated_at?: string
          value: string
          visibility?: Database["public"]["Enums"]["contact_visibility"]
        }
        Update: {
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["contact_field_kind"]
          label?: string | null
          person_id?: string
          updated_at?: string
          value?: string
          visibility?: Database["public"]["Enums"]["contact_visibility"]
        }
        Relationships: [
          {
            foreignKeyName: "person_contact_fields_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      person_permissions: {
        Row: {
          created_at: string
          granted_by: string | null
          id: string
          permission: Database["public"]["Enums"]["app_permission"]
          person_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          granted_by?: string | null
          id?: string
          permission: Database["public"]["Enums"]["app_permission"]
          person_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          granted_by?: string | null
          id?: string
          permission?: Database["public"]["Enums"]["app_permission"]
          person_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "person_permissions_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_permissions_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      portal_intro: {
        Row: {
          created_at: string
          dismissed_at: string | null
          guide_read_at: string | null
          person_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          dismissed_at?: string | null
          guide_read_at?: string | null
          person_id?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          dismissed_at?: string | null
          guide_read_at?: string | null
          person_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "portal_intro_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: true
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      positions: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_default: boolean
          is_lead: boolean
          leads_unit_id: string | null
          max_holders: number | null
          sort_order: number
          title: string
          unit_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_default?: boolean
          is_lead?: boolean
          leads_unit_id?: string | null
          max_holders?: number | null
          sort_order?: number
          title: string
          unit_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_default?: boolean
          is_lead?: boolean
          leads_unit_id?: string | null
          max_holders?: number | null
          sort_order?: number
          title?: string
          unit_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "positions_leads_unit_id_fkey"
            columns: ["leads_unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "positions_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          last_used_at: string | null
          p256dh: string
          person_id: string
          updated_at: string
          user_agent: string | null
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          last_used_at?: string | null
          p256dh: string
          person_id?: string
          updated_at?: string
          user_agent?: string | null
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          last_used_at?: string | null
          p256dh?: string
          person_id?: string
          updated_at?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      task_activity: {
        Row: {
          actor_id: string | null
          created_at: string
          data: Json
          id: string
          kind: string
          task_id: string
          updated_at: string
        }
        Insert: {
          actor_id?: string | null
          created_at?: string
          data?: Json
          id?: string
          kind: string
          task_id: string
          updated_at?: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          data?: Json
          id?: string
          kind?: string
          task_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_activity_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_activity_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_assignees: {
        Row: {
          created_at: string
          id: string
          person_id: string
          task_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          person_id: string
          task_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          person_id?: string
          task_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_assignees_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_assignees_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_comments: {
        Row: {
          author_id: string | null
          body: string
          created_at: string
          edited_at: string | null
          id: string
          task_id: string
          updated_at: string
        }
        Insert: {
          author_id?: string | null
          body: string
          created_at?: string
          edited_at?: string | null
          id?: string
          task_id: string
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          body?: string
          created_at?: string
          edited_at?: string | null
          id?: string
          task_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_comments_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_cost_items: {
        Row: {
          actual_total_eur: number | null
          actual_unit_price_eur: number | null
          created_at: string
          created_by: string | null
          estimated_total_eur: number | null
          estimated_unit_price_eur: number | null
          id: string
          name: string
          notes: string | null
          quantity: number
          task_id: string
          updated_at: string
        }
        Insert: {
          actual_total_eur?: number | null
          actual_unit_price_eur?: number | null
          created_at?: string
          created_by?: string | null
          estimated_total_eur?: number | null
          estimated_unit_price_eur?: number | null
          id?: string
          name: string
          notes?: string | null
          quantity?: number
          task_id: string
          updated_at?: string
        }
        Update: {
          actual_total_eur?: number | null
          actual_unit_price_eur?: number | null
          created_at?: string
          created_by?: string | null
          estimated_total_eur?: number | null
          estimated_unit_price_eur?: number | null
          id?: string
          name?: string
          notes?: string | null
          quantity?: number
          task_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_cost_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_cost_items_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_dependencies: {
        Row: {
          created_at: string
          depends_on_task_id: string
          id: string
          task_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          depends_on_task_id: string
          id?: string
          task_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          depends_on_task_id?: string
          id?: string
          task_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_dependencies_depends_on_task_id_fkey"
            columns: ["depends_on_task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_dependencies_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_links: {
        Row: {
          created_at: string
          id: string
          mime_type: string | null
          task_id: string
          title: string | null
          updated_at: string
          url: string
        }
        Insert: {
          created_at?: string
          id?: string
          mime_type?: string | null
          task_id: string
          title?: string | null
          updated_at?: string
          url: string
        }
        Update: {
          created_at?: string
          id?: string
          mime_type?: string | null
          task_id?: string
          title?: string | null
          updated_at?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_links_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_parts: {
        Row: {
          created_at: string
          id: string
          part_request_id: string
          task_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          part_request_id: string
          task_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          part_request_id?: string
          task_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_parts_part_request_id_fkey"
            columns: ["part_request_id"]
            isOneToOne: false
            referencedRelation: "part_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_parts_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          due_date: string | null
          estimated_hours: number | null
          id: string
          milestone_id: string | null
          parent_task_id: string | null
          priority: Database["public"]["Enums"]["task_priority"]
          progress: number | null
          start_date: string | null
          status: Database["public"]["Enums"]["task_status"]
          title: string
          unit_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          estimated_hours?: number | null
          id?: string
          milestone_id?: string | null
          parent_task_id?: string | null
          priority?: Database["public"]["Enums"]["task_priority"]
          progress?: number | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          title: string
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          estimated_hours?: number | null
          id?: string
          milestone_id?: string | null
          parent_task_id?: string | null
          priority?: Database["public"]["Enums"]["task_priority"]
          progress?: number | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          title?: string
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "milestones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_parent_task_id_fkey"
            columns: ["parent_task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      time_entries: {
        Row: {
          created_at: string
          created_by: string | null
          hours: number
          id: string
          note: string | null
          person_id: string
          task_id: string
          updated_at: string
          worked_on: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          hours: number
          id?: string
          note?: string | null
          person_id?: string
          task_id: string
          updated_at?: string
          worked_on?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          hours?: number
          id?: string
          note?: string | null
          person_id?: string
          task_id?: string
          updated_at?: string
          worked_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_entries_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      unit_partner_owners: {
        Row: {
          created_at: string
          id: string
          person_id: string
          unit_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          person_id: string
          unit_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          person_id?: string
          unit_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "unit_partner_owners_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unit_partner_owners_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      units: {
        Row: {
          color: string | null
          created_at: string
          description: string | null
          id: string
          kind: Database["public"]["Enums"]["unit_kind"]
          name: string
          parent_id: string | null
          slug: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          color?: string | null
          created_at?: string
          description?: string | null
          id?: string
          kind: Database["public"]["Enums"]["unit_kind"]
          name: string
          parent_id?: string | null
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          color?: string | null
          created_at?: string
          description?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["unit_kind"]
          name?: string
          parent_id?: string | null
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "units_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      assign_onboarding: {
        Args: { p_person_id: string; p_template_id: string }
        Returns: string
      }
      can_edit_company: { Args: { p_company_id: string }; Returns: boolean }
      can_edit_part_request: { Args: { p_id: string }; Returns: boolean }
      can_edit_task: { Args: { p_task_id: string }; Returns: boolean }
      can_see_company: { Args: { p_company_id: string }; Returns: boolean }
      can_work_checklist: { Args: { p_checklist_id: string }; Returns: boolean }
      claim_push_notifications: {
        Args: { p_limit?: number }
        Returns: {
          body: string
          id: string
          person_id: string
          title: string
          type: Database["public"]["Enums"]["notification_type"]
          url: string
        }[]
      }
      contract_company: { Args: { p_contract_id: string }; Returns: string }
      create_due_notifications: { Args: never; Returns: number }
      create_partner_reminders: { Args: never; Returns: number }
      current_person_id: { Args: never; Returns: string }
      has_other_active_admin: {
        Args: { excluded_person: string }
        Returns: boolean
      }
      has_permission: {
        Args: { p: Database["public"]["Enums"]["app_permission"] }
        Returns: boolean
      }
      hook_before_user_created: { Args: { event: Json }; Returns: Json }
      inventory_item_partners: {
        Args: { p_item_id: string }
        Returns: {
          company_id: string
          company_name: string
        }[]
      }
      is_allowed_email: { Args: { email: string }; Returns: boolean }
      is_board: { Args: never; Returns: boolean }
      is_board_member: { Args: never; Returns: boolean }
      is_company_owner: { Args: { p_company_id: string }; Returns: boolean }
      is_current_assignment: { Args: { ended_on: string }; Returns: boolean }
      is_member: { Args: never; Returns: boolean }
      log_task_activity: {
        Args: { p_data: Json; p_kind: string; p_task_id: string }
        Returns: undefined
      }
      notify: {
        Args: {
          p_body: string
          p_person_id: string
          p_title: string
          p_type: Database["public"]["Enums"]["notification_type"]
          p_url: string
        }
        Returns: undefined
      }
      partner_tiers: {
        Args: { p_season?: number }
        Returns: {
          company_id: string
          season_start_year: number
          tier: Database["public"]["Enums"]["partner_tier"]
        }[]
      }
      season_of: { Args: { p_date: string }; Returns: number }
      task_hours: {
        Args: { p_task_id: string }
        Returns: {
          own_hours: number
          total_hours: number
        }[]
      }
      task_subtree_ids: { Args: { p_task_id: string }; Returns: string[] }
      uncontacted_company_ids: {
        Args: never
        Returns: {
          company_id: string
        }[]
      }
    }
    Enums: {
      app_permission:
        | "admin"
        | "manage_org"
        | "manage_tasks"
        | "manage_parts"
        | "manage_partners"
        | "manage_onboarding"
      assignment_kind: "primary" | "secondary"
      company_status:
        | "prospect"
        | "contacted"
        | "negotiating"
        | "partner"
        | "former"
        | "declined"
      contact_field_kind: "phone" | "telegram" | "linkedin" | "other"
      contact_visibility: "only_me" | "board" | "all_members"
      contract_status: "draft" | "sent" | "signed" | "ended" | "cancelled"
      interaction_kind: "email" | "call" | "meeting" | "other"
      inventory_reason:
        | "received"
        | "used"
        | "borrowed"
        | "returned"
        | "adjusted"
        | "lost"
      milestone_status: "planned" | "active" | "done" | "cancelled"
      notification_type:
        | "task_assigned"
        | "task_comment"
        | "task_status"
        | "task_due"
        | "part_status"
        | "part_new"
        | "position_assigned"
        | "onboarding_assigned"
        | "partner_follow_up"
        | "obligation_due"
        | "contract_ending"
      obligation_status: "todo" | "done" | "cancelled"
      part_status:
        | "requested"
        | "sourcing"
        | "secured"
        | "ordered"
        | "received"
        | "cancelled"
      partner_tier: "main" | "gold" | "silver" | "bronze" | "supporter"
      sourcing_method:
        | "undecided"
        | "partner_in_kind"
        | "partner_discount"
        | "purchase"
        | "in_house"
      task_priority: "low" | "normal" | "high" | "urgent"
      task_status:
        | "todo"
        | "in_progress"
        | "blocked"
        | "review"
        | "done"
        | "cancelled"
      unit_kind: "board" | "team" | "subteam" | "group"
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
      app_permission: [
        "admin",
        "manage_org",
        "manage_tasks",
        "manage_parts",
        "manage_partners",
        "manage_onboarding",
      ],
      assignment_kind: ["primary", "secondary"],
      company_status: [
        "prospect",
        "contacted",
        "negotiating",
        "partner",
        "former",
        "declined",
      ],
      contact_field_kind: ["phone", "telegram", "linkedin", "other"],
      contact_visibility: ["only_me", "board", "all_members"],
      contract_status: ["draft", "sent", "signed", "ended", "cancelled"],
      interaction_kind: ["email", "call", "meeting", "other"],
      inventory_reason: [
        "received",
        "used",
        "borrowed",
        "returned",
        "adjusted",
        "lost",
      ],
      milestone_status: ["planned", "active", "done", "cancelled"],
      notification_type: [
        "task_assigned",
        "task_comment",
        "task_status",
        "task_due",
        "part_status",
        "part_new",
        "position_assigned",
        "onboarding_assigned",
        "partner_follow_up",
        "obligation_due",
        "contract_ending",
      ],
      obligation_status: ["todo", "done", "cancelled"],
      part_status: [
        "requested",
        "sourcing",
        "secured",
        "ordered",
        "received",
        "cancelled",
      ],
      partner_tier: ["main", "gold", "silver", "bronze", "supporter"],
      sourcing_method: [
        "undecided",
        "partner_in_kind",
        "partner_discount",
        "purchase",
        "in_house",
      ],
      task_priority: ["low", "normal", "high", "urgent"],
      task_status: [
        "todo",
        "in_progress",
        "blocked",
        "review",
        "done",
        "cancelled",
      ],
      unit_kind: ["board", "team", "subteam", "group"],
    },
  },
} as const
