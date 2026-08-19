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
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      academic_announcement_attachments: {
        Row: {
          announcement_id: string
          created_at: string
          id: string
          media_asset_id: string
        }
        Insert: {
          announcement_id: string
          created_at?: string
          id?: string
          media_asset_id: string
        }
        Update: {
          announcement_id?: string
          created_at?: string
          id?: string
          media_asset_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academic_announcement_attachments_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "academic_announcements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academic_announcement_attachments_media_asset_id_fkey"
            columns: ["media_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      academic_announcement_deliveries: {
        Row: {
          announcement_id: string
          delivered_at: string
          user_id: string
        }
        Insert: {
          announcement_id: string
          delivered_at?: string
          user_id: string
        }
        Update: {
          announcement_id?: string
          delivered_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academic_announcement_deliveries_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "academic_announcements"
            referencedColumns: ["id"]
          },
        ]
      }
      academic_announcements: {
        Row: {
          author_id: string
          body: string
          category: string
          course_offering_id: string | null
          created_at: string
          department_id: string | null
          expires_at: string | null
          faculty_id: string | null
          id: string
          institution_id: string
          programme_id: string | null
          published_at: string
          scope_type: string
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          author_id: string
          body: string
          category?: string
          course_offering_id?: string | null
          created_at?: string
          department_id?: string | null
          expires_at?: string | null
          faculty_id?: string | null
          id?: string
          institution_id: string
          programme_id?: string | null
          published_at?: string
          scope_type: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          category?: string
          course_offering_id?: string | null
          created_at?: string
          department_id?: string | null
          expires_at?: string | null
          faculty_id?: string | null
          id?: string
          institution_id?: string
          programme_id?: string | null
          published_at?: string
          scope_type?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "academic_announcements_department_scope_fkey"
            columns: ["department_id", "institution_id", "faculty_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id", "institution_id", "faculty_id"]
          },
          {
            foreignKeyName: "academic_announcements_faculty_scope_fkey"
            columns: ["faculty_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "faculties"
            referencedColumns: ["id", "institution_id"]
          },
          {
            foreignKeyName: "academic_announcements_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academic_announcements_offering_scope_fkey"
            columns: ["course_offering_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "course_offerings"
            referencedColumns: ["id", "institution_id"]
          },
          {
            foreignKeyName: "academic_announcements_programme_scope_fkey"
            columns: ["programme_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "institution_id"]
          },
        ]
      }
      academic_courses: {
        Row: {
          code: string
          created_at: string
          credit_units: number | null
          department_id: string
          description: string | null
          id: string
          institution_id: string
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          credit_units?: number | null
          department_id: string
          description?: string | null
          id?: string
          institution_id: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          credit_units?: number | null
          department_id?: string
          description?: string | null
          id?: string
          institution_id?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "academic_courses_department_scope_fkey"
            columns: ["department_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id", "institution_id"]
          },
          {
            foreignKeyName: "academic_courses_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      academic_discussions: {
        Row: {
          academic_space_id: string
          author_id: string
          body: string
          created_at: string
          id: string
          title: string
          updated_at: string
        }
        Insert: {
          academic_space_id: string
          author_id: string
          body: string
          created_at?: string
          id?: string
          title: string
          updated_at?: string
        }
        Update: {
          academic_space_id?: string
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "academic_discussions_academic_space_id_fkey"
            columns: ["academic_space_id"]
            isOneToOne: false
            referencedRelation: "academic_spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      academic_milestones: {
        Row: {
          academic_session_id: string
          achieved_on: string
          created_at: string
          created_by: string
          description: string | null
          id: string
          institution_id: string
          level_id: string
          milestone_type: string
          programme_id: string
          semester_id: string
          source_type: string
          title: string
          updated_at: string
          user_id: string
          verification_status: string
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          academic_session_id: string
          achieved_on: string
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          institution_id: string
          level_id: string
          milestone_type: string
          programme_id: string
          semester_id: string
          source_type: string
          title: string
          updated_at?: string
          user_id: string
          verification_status: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          academic_session_id?: string
          achieved_on?: string
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          institution_id?: string
          level_id?: string
          milestone_type?: string
          programme_id?: string
          semester_id?: string
          source_type?: string
          title?: string
          updated_at?: string
          user_id?: string
          verification_status?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "academic_milestones_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academic_milestones_level_scope_fkey"
            columns: ["level_id", "institution_id", "programme_id"]
            isOneToOne: false
            referencedRelation: "levels"
            referencedColumns: ["id", "institution_id", "programme_id"]
          },
          {
            foreignKeyName: "academic_milestones_programme_scope_fkey"
            columns: ["programme_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "institution_id"]
          },
          {
            foreignKeyName: "academic_milestones_semester_scope_fkey"
            columns: ["semester_id", "institution_id", "academic_session_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id", "institution_id", "academic_session_id"]
          },
          {
            foreignKeyName: "academic_milestones_session_scope_fkey"
            columns: ["academic_session_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "academic_sessions"
            referencedColumns: ["id", "institution_id"]
          },
        ]
      }
      academic_progressions: {
        Row: {
          academic_session_id: string
          completed_on: string | null
          created_at: string
          created_by: string
          id: string
          institution_id: string
          level_id: string
          notes: string | null
          programme_id: string
          progression_status: string
          semester_id: string
          source_type: string
          started_on: string | null
          updated_at: string
          user_id: string
          verification_status: string
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          academic_session_id: string
          completed_on?: string | null
          created_at?: string
          created_by: string
          id?: string
          institution_id: string
          level_id: string
          notes?: string | null
          programme_id: string
          progression_status: string
          semester_id: string
          source_type: string
          started_on?: string | null
          updated_at?: string
          user_id: string
          verification_status: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          academic_session_id?: string
          completed_on?: string | null
          created_at?: string
          created_by?: string
          id?: string
          institution_id?: string
          level_id?: string
          notes?: string | null
          programme_id?: string
          progression_status?: string
          semester_id?: string
          source_type?: string
          started_on?: string | null
          updated_at?: string
          user_id?: string
          verification_status?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "academic_progressions_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academic_progressions_level_scope_fkey"
            columns: ["level_id", "institution_id", "programme_id"]
            isOneToOne: false
            referencedRelation: "levels"
            referencedColumns: ["id", "institution_id", "programme_id"]
          },
          {
            foreignKeyName: "academic_progressions_programme_scope_fkey"
            columns: ["programme_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "institution_id"]
          },
          {
            foreignKeyName: "academic_progressions_semester_scope_fkey"
            columns: ["semester_id", "institution_id", "academic_session_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id", "institution_id", "academic_session_id"]
          },
          {
            foreignKeyName: "academic_progressions_session_scope_fkey"
            columns: ["academic_session_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "academic_sessions"
            referencedColumns: ["id", "institution_id"]
          },
        ]
      }
      academic_sessions: {
        Row: {
          created_at: string
          ends_on: string
          id: string
          institution_id: string
          name: string
          starts_on: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          ends_on: string
          id?: string
          institution_id: string
          name: string
          starts_on: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          ends_on?: string
          id?: string
          institution_id?: string
          name?: string
          starts_on?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "academic_sessions_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      academic_space_memberships: {
        Row: {
          academic_space_id: string
          id: string
          joined_at: string
          role: string
          user_id: string
        }
        Insert: {
          academic_space_id: string
          id?: string
          joined_at?: string
          role?: string
          user_id: string
        }
        Update: {
          academic_space_id?: string
          id?: string
          joined_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academic_space_memberships_academic_space_id_fkey"
            columns: ["academic_space_id"]
            isOneToOne: false
            referencedRelation: "academic_spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      academic_spaces: {
        Row: {
          course_offering_id: string | null
          created_at: string
          created_by: string | null
          department_id: string | null
          description: string | null
          faculty_id: string | null
          id: string
          institution_id: string
          is_official: boolean
          is_open: boolean
          name: string
          programme_id: string | null
          scope_id: string | null
          scope_type: string
          updated_at: string
        }
        Insert: {
          course_offering_id?: string | null
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          description?: string | null
          faculty_id?: string | null
          id?: string
          institution_id: string
          is_official?: boolean
          is_open?: boolean
          name: string
          programme_id?: string | null
          scope_id?: string | null
          scope_type: string
          updated_at?: string
        }
        Update: {
          course_offering_id?: string | null
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          description?: string | null
          faculty_id?: string | null
          id?: string
          institution_id?: string
          is_official?: boolean
          is_open?: boolean
          name?: string
          programme_id?: string | null
          scope_id?: string | null
          scope_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "academic_spaces_department_scope_fkey"
            columns: ["department_id", "institution_id", "faculty_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id", "institution_id", "faculty_id"]
          },
          {
            foreignKeyName: "academic_spaces_faculty_scope_fkey"
            columns: ["faculty_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "faculties"
            referencedColumns: ["id", "institution_id"]
          },
          {
            foreignKeyName: "academic_spaces_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academic_spaces_offering_scope_fkey"
            columns: ["course_offering_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "course_offerings"
            referencedColumns: ["id", "institution_id"]
          },
          {
            foreignKeyName: "academic_spaces_programme_scope_fkey"
            columns: ["programme_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "institution_id"]
          },
        ]
      }
      account_appeals: {
        Row: {
          admin_notes: string | null
          created_at: string | null
          id: string
          reason: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          user_id: string
        }
        Insert: {
          admin_notes?: string | null
          created_at?: string | null
          id?: string
          reason: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id: string
        }
        Update: {
          admin_notes?: string | null
          created_at?: string | null
          id?: string
          reason?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_appeals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_announcements: {
        Row: {
          allow_replies: boolean
          body: string
          category: string
          closed_at: string | null
          created_at: string | null
          created_by: string
          id: string
          status: string
          title: string
          updated_at: string | null
        }
        Insert: {
          allow_replies?: boolean
          body: string
          category: string
          closed_at?: string | null
          created_at?: string | null
          created_by: string
          id?: string
          status?: string
          title: string
          updated_at?: string | null
        }
        Update: {
          allow_replies?: boolean
          body?: string
          category?: string
          closed_at?: string | null
          created_at?: string | null
          created_by?: string
          id?: string
          status?: string
          title?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      admin_users: {
        Row: {
          created_at: string | null
          id: string
          permissions: Json
          role: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          permissions?: Json
          role?: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          permissions?: Json
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_users_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      announcement_replies: {
        Row: {
          announcement_id: string
          content: string
          created_at: string | null
          id: string
          user_id: string
        }
        Insert: {
          announcement_id: string
          content: string
          created_at?: string | null
          id?: string
          user_id: string
        }
        Update: {
          announcement_id?: string
          content?: string
          created_at?: string | null
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_replies_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "admin_announcements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcement_replies_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          admin_id: string
          created_at: string | null
          id: string
          metadata: Json | null
          target_id: string | null
          target_type: string | null
        }
        Insert: {
          action: string
          admin_id: string
          created_at?: string | null
          id?: string
          metadata?: Json | null
          target_id?: string | null
          target_type?: string | null
        }
        Update: {
          action?: string
          admin_id?: string
          created_at?: string | null
          id?: string
          metadata?: Json | null
          target_id?: string | null
          target_type?: string | null
        }
        Relationships: []
      }
      blocked_users: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string | null
          id: string
        }
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string | null
          id?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string | null
          id?: string
        }
        Relationships: []
      }
      communities: {
        Row: {
          avatar_url: string | null
          banner_url: string | null
          created_at: string | null
          description: string | null
          id: string
          join_policy: string
          member_count: number
          name: string
          owner_id: string
          school_id: string | null
          slug: string
          updated_at: string | null
          visibility: string
        }
        Insert: {
          avatar_url?: string | null
          banner_url?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          join_policy?: string
          member_count?: number
          name: string
          owner_id: string
          school_id?: string | null
          slug: string
          updated_at?: string | null
          visibility?: string
        }
        Update: {
          avatar_url?: string | null
          banner_url?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          join_policy?: string
          member_count?: number
          name?: string
          owner_id?: string
          school_id?: string | null
          slug?: string
          updated_at?: string | null
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "communities_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      community_join_requests: {
        Row: {
          community_id: string
          created_at: string | null
          id: string
          status: string
          user_id: string
        }
        Insert: {
          community_id: string
          created_at?: string | null
          id?: string
          status?: string
          user_id: string
        }
        Update: {
          community_id?: string
          created_at?: string | null
          id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_join_requests_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_join_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      community_members: {
        Row: {
          community_id: string
          id: string
          joined_at: string | null
          role: string
          user_id: string
        }
        Insert: {
          community_id: string
          id?: string
          joined_at?: string | null
          role?: string
          user_id: string
        }
        Update: {
          community_id?: string
          id?: string
          joined_at?: string | null
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_members_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_members: {
        Row: {
          conversation_id: string
          draft_text: string | null
          id: string
          is_archived: boolean
          is_muted: boolean
          is_pinned: boolean
          joined_at: string | null
          last_read_at: string | null
          role: string
          user_id: string
        }
        Insert: {
          conversation_id: string
          draft_text?: string | null
          id?: string
          is_archived?: boolean
          is_muted?: boolean
          is_pinned?: boolean
          joined_at?: string | null
          last_read_at?: string | null
          role?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          draft_text?: string | null
          id?: string
          is_archived?: boolean
          is_muted?: boolean
          is_pinned?: boolean
          joined_at?: string | null
          last_read_at?: string | null
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_members_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_typing: {
        Row: {
          conversation_id: string
          is_recording: boolean
          is_typing: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          conversation_id: string
          is_recording?: boolean
          is_typing?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          is_recording?: boolean
          is_typing?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_typing_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          avatar_url: string | null
          community_id: string | null
          context_type: string | null
          course_offering_id: string | null
          created_at: string | null
          created_by: string | null
          id: string
          last_message_at: string | null
          title: string | null
          type: string
          updated_at: string | null
        }
        Insert: {
          avatar_url?: string | null
          community_id?: string | null
          context_type?: string | null
          course_offering_id?: string | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          last_message_at?: string | null
          title?: string | null
          type: string
          updated_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          community_id?: string | null
          context_type?: string | null
          course_offering_id?: string | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          last_message_at?: string | null
          title?: string | null
          type?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversations_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_course_offering_id_fkey"
            columns: ["course_offering_id"]
            isOneToOne: false
            referencedRelation: "course_offerings"
            referencedColumns: ["id"]
          },
        ]
      }
      course_assignment_attachments: {
        Row: {
          assignment_id: string
          created_at: string
          id: string
          institution_id: string
          media_asset_id: string
        }
        Insert: {
          assignment_id: string
          created_at?: string
          id?: string
          institution_id: string
          media_asset_id: string
        }
        Update: {
          assignment_id?: string
          created_at?: string
          id?: string
          institution_id?: string
          media_asset_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_assignment_attachments_assignment_fkey"
            columns: ["assignment_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "course_assignments"
            referencedColumns: ["id", "institution_id"]
          },
          {
            foreignKeyName: "course_assignment_attachments_media_asset_id_fkey"
            columns: ["media_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      course_assignments: {
        Row: {
          author_id: string
          course_offering_id: string
          created_at: string
          description: string | null
          due_at: string | null
          id: string
          institution_id: string
          published_at: string
          source_type: string
          status: string
          title: string
          updated_at: string
          verification_status: string
        }
        Insert: {
          author_id: string
          course_offering_id: string
          created_at?: string
          description?: string | null
          due_at?: string | null
          id?: string
          institution_id: string
          published_at?: string
          source_type?: string
          status?: string
          title: string
          updated_at?: string
          verification_status?: string
        }
        Update: {
          author_id?: string
          course_offering_id?: string
          created_at?: string
          description?: string | null
          due_at?: string | null
          id?: string
          institution_id?: string
          published_at?: string
          source_type?: string
          status?: string
          title?: string
          updated_at?: string
          verification_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_assignments_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_assignments_offering_scope_fkey"
            columns: ["course_offering_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "course_offerings"
            referencedColumns: ["id", "institution_id"]
          },
        ]
      }
      course_enrollments: {
        Row: {
          course_offering_id: string
          created_at: string
          ended_at: string | null
          enrolled_at: string | null
          enrollment_source: string
          id: string
          institution_id: string
          requested_at: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          course_offering_id: string
          created_at?: string
          ended_at?: string | null
          enrolled_at?: string | null
          enrollment_source: string
          id?: string
          institution_id: string
          requested_at?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status: string
          updated_at?: string
          user_id: string
        }
        Update: {
          course_offering_id?: string
          created_at?: string
          ended_at?: string | null
          enrolled_at?: string | null
          enrollment_source?: string
          id?: string
          institution_id?: string
          requested_at?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_enrollments_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_enrollments_offering_scope_fkey"
            columns: ["course_offering_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "course_offerings"
            referencedColumns: ["id", "institution_id"]
          },
        ]
      }
      course_exams: {
        Row: {
          author_id: string
          course_offering_id: string
          created_at: string
          exam_at: string
          id: string
          institution_id: string
          location: string | null
          notes: string | null
          published_at: string
          source_type: string
          status: string
          title: string
          topics: string | null
          updated_at: string
          verification_status: string
        }
        Insert: {
          author_id: string
          course_offering_id: string
          created_at?: string
          exam_at: string
          id?: string
          institution_id: string
          location?: string | null
          notes?: string | null
          published_at?: string
          source_type?: string
          status?: string
          title: string
          topics?: string | null
          updated_at?: string
          verification_status?: string
        }
        Update: {
          author_id?: string
          course_offering_id?: string
          created_at?: string
          exam_at?: string
          id?: string
          institution_id?: string
          location?: string | null
          notes?: string | null
          published_at?: string
          source_type?: string
          status?: string
          title?: string
          topics?: string | null
          updated_at?: string
          verification_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_exams_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_exams_offering_scope_fkey"
            columns: ["course_offering_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "course_offerings"
            referencedColumns: ["id", "institution_id"]
          },
        ]
      }
      course_join_codes: {
        Row: {
          code_hash: string
          code_hint: string
          course_offering_id: string
          created_at: string
          created_by: string
          expires_at: string
          id: string
          institution_id: string
          max_uses: number | null
          revoked_at: string | null
          status: string
          use_count: number
        }
        Insert: {
          code_hash: string
          code_hint: string
          course_offering_id: string
          created_at?: string
          created_by: string
          expires_at: string
          id?: string
          institution_id: string
          max_uses?: number | null
          revoked_at?: string | null
          status?: string
          use_count?: number
        }
        Update: {
          code_hash?: string
          code_hint?: string
          course_offering_id?: string
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          institution_id?: string
          max_uses?: number | null
          revoked_at?: string | null
          status?: string
          use_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "course_join_codes_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_join_codes_offering_scope_fkey"
            columns: ["course_offering_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "course_offerings"
            referencedColumns: ["id", "institution_id"]
          },
        ]
      }
      course_materials: {
        Row: {
          course_offering_id: string
          created_at: string
          description: string | null
          id: string
          institution_id: string
          material_type: string
          media_asset_id: string
          published_at: string | null
          published_by: string
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          course_offering_id: string
          created_at?: string
          description?: string | null
          id?: string
          institution_id: string
          material_type?: string
          media_asset_id: string
          published_at?: string | null
          published_by: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          course_offering_id?: string
          created_at?: string
          description?: string | null
          id?: string
          institution_id?: string
          material_type?: string
          media_asset_id?: string
          published_at?: string | null
          published_by?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_materials_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_materials_media_asset_id_fkey"
            columns: ["media_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_materials_offering_scope_fkey"
            columns: ["course_offering_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "course_offerings"
            referencedColumns: ["id", "institution_id"]
          },
        ]
      }
      course_meetings: {
        Row: {
          course_offering_id: string
          created_at: string
          created_by: string
          day_of_week: number
          end_time: string
          ends_on: string | null
          id: string
          institution_id: string
          meeting_type: string
          room: string | null
          start_time: string
          starts_on: string | null
          timezone: string
          updated_at: string
        }
        Insert: {
          course_offering_id: string
          created_at?: string
          created_by: string
          day_of_week: number
          end_time: string
          ends_on?: string | null
          id?: string
          institution_id: string
          meeting_type?: string
          room?: string | null
          start_time: string
          starts_on?: string | null
          timezone?: string
          updated_at?: string
        }
        Update: {
          course_offering_id?: string
          created_at?: string
          created_by?: string
          day_of_week?: number
          end_time?: string
          ends_on?: string | null
          id?: string
          institution_id?: string
          meeting_type?: string
          room?: string | null
          start_time?: string
          starts_on?: string | null
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_meetings_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_meetings_offering_scope_fkey"
            columns: ["course_offering_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "course_offerings"
            referencedColumns: ["id", "institution_id"]
          },
        ]
      }
      course_notices: {
        Row: {
          author_id: string
          body: string
          course_offering_id: string
          created_at: string
          id: string
          institution_id: string
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          author_id: string
          body: string
          course_offering_id: string
          created_at?: string
          id?: string
          institution_id: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          course_offering_id?: string
          created_at?: string
          id?: string
          institution_id?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_notices_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_notices_offering_scope_fkey"
            columns: ["course_offering_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "course_offerings"
            referencedColumns: ["id", "institution_id"]
          },
        ]
      }
      course_offerings: {
        Row: {
          academic_session_id: string
          capacity: number | null
          course_id: string
          created_at: string
          id: string
          institution_id: string
          join_policy: string
          level_id: string
          programme_id: string
          section: string
          semester_id: string
          status: string
          updated_at: string
        }
        Insert: {
          academic_session_id: string
          capacity?: number | null
          course_id: string
          created_at?: string
          id?: string
          institution_id: string
          join_policy?: string
          level_id: string
          programme_id: string
          section?: string
          semester_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          academic_session_id?: string
          capacity?: number | null
          course_id?: string
          created_at?: string
          id?: string
          institution_id?: string
          join_policy?: string
          level_id?: string
          programme_id?: string
          section?: string
          semester_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_offerings_course_scope_fkey"
            columns: ["course_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "academic_courses"
            referencedColumns: ["id", "institution_id"]
          },
          {
            foreignKeyName: "course_offerings_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_offerings_level_scope_fkey"
            columns: ["level_id", "institution_id", "programme_id"]
            isOneToOne: false
            referencedRelation: "levels"
            referencedColumns: ["id", "institution_id", "programme_id"]
          },
          {
            foreignKeyName: "course_offerings_programme_scope_fkey"
            columns: ["programme_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "institution_id"]
          },
          {
            foreignKeyName: "course_offerings_semester_scope_fkey"
            columns: ["semester_id", "institution_id", "academic_session_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id", "institution_id", "academic_session_id"]
          },
          {
            foreignKeyName: "course_offerings_session_scope_fkey"
            columns: ["academic_session_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "academic_sessions"
            referencedColumns: ["id", "institution_id"]
          },
        ]
      }
      course_schedule_change_audit: {
        Row: {
          announcement_id: string
          changed_at: string
          changed_by: string
          course_meeting_id: string
          course_offering_id: string
          id: string
          institution_id: string
          new_values: Json
          old_values: Json
          reason: string
        }
        Insert: {
          announcement_id: string
          changed_at?: string
          changed_by: string
          course_meeting_id: string
          course_offering_id: string
          id?: string
          institution_id: string
          new_values: Json
          old_values: Json
          reason: string
        }
        Update: {
          announcement_id?: string
          changed_at?: string
          changed_by?: string
          course_meeting_id?: string
          course_offering_id?: string
          id?: string
          institution_id?: string
          new_values?: Json
          old_values?: Json
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_schedule_audit_offering_scope_fkey"
            columns: ["course_offering_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "course_offerings"
            referencedColumns: ["id", "institution_id"]
          },
          {
            foreignKeyName: "course_schedule_change_audit_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "academic_announcements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_schedule_change_audit_course_meeting_id_fkey"
            columns: ["course_meeting_id"]
            isOneToOne: false
            referencedRelation: "course_meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_schedule_change_audit_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      course_staff_assignments: {
        Row: {
          assigned_at: string
          assigned_by: string
          course_offering_id: string
          ended_at: string | null
          id: string
          institution_id: string
          staff_role: string
          status: string
          user_id: string
        }
        Insert: {
          assigned_at?: string
          assigned_by: string
          course_offering_id: string
          ended_at?: string | null
          id?: string
          institution_id: string
          staff_role: string
          status?: string
          user_id: string
        }
        Update: {
          assigned_at?: string
          assigned_by?: string
          course_offering_id?: string
          ended_at?: string | null
          id?: string
          institution_id?: string
          staff_role?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_staff_assignments_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_staff_assignments_offering_scope_fkey"
            columns: ["course_offering_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "course_offerings"
            referencedColumns: ["id", "institution_id"]
          },
        ]
      }
      courses: {
        Row: {
          code: string | null
          color: string | null
          created_at: string | null
          description: string | null
          id: string
          lecturer: string | null
          name: string
          school_id: string | null
          semester: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          code?: string | null
          color?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          lecturer?: string | null
          name: string
          school_id?: string | null
          semester?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          code?: string | null
          color?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          lecturer?: string | null
          name?: string
          school_id?: string | null
          semester?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "courses_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      departments: {
        Row: {
          code: string | null
          created_at: string
          faculty_id: string
          id: string
          institution_id: string
          name: string
          status: string
          updated_at: string
        }
        Insert: {
          code?: string | null
          created_at?: string
          faculty_id: string
          id?: string
          institution_id: string
          name: string
          status?: string
          updated_at?: string
        }
        Update: {
          code?: string | null
          created_at?: string
          faculty_id?: string
          id?: string
          institution_id?: string
          name?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "departments_faculty_scope_fkey"
            columns: ["faculty_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "faculties"
            referencedColumns: ["id", "institution_id"]
          },
          {
            foreignKeyName: "departments_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      exams: {
        Row: {
          course_id: string | null
          course_offering_id: string | null
          created_at: string | null
          exam_date: string
          id: string
          linked_exam_id: string | null
          location: string | null
          notes: string | null
          reminder_at: string | null
          source_type: string
          title: string
          topics: string | null
          updated_at: string | null
          user_id: string
          verification_status: string
        }
        Insert: {
          course_id?: string | null
          course_offering_id?: string | null
          created_at?: string | null
          exam_date: string
          id?: string
          linked_exam_id?: string | null
          location?: string | null
          notes?: string | null
          reminder_at?: string | null
          source_type?: string
          title: string
          topics?: string | null
          updated_at?: string | null
          user_id: string
          verification_status?: string
        }
        Update: {
          course_id?: string | null
          course_offering_id?: string | null
          created_at?: string | null
          exam_date?: string
          id?: string
          linked_exam_id?: string | null
          location?: string | null
          notes?: string | null
          reminder_at?: string | null
          source_type?: string
          title?: string
          topics?: string | null
          updated_at?: string | null
          user_id?: string
          verification_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "exams_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exams_course_offering_id_fkey"
            columns: ["course_offering_id"]
            isOneToOne: false
            referencedRelation: "course_offerings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exams_linked_exam_id_fkey"
            columns: ["linked_exam_id"]
            isOneToOne: false
            referencedRelation: "course_exams"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_categories: {
        Row: {
          color: string | null
          created_at: string
          id: string
          name: string
          user_id: string
        }
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          name: string
          user_id: string
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      expense_receipts: {
        Row: {
          created_at: string
          expense_id: string
          file_name: string | null
          id: string
          media_asset_id: string | null
          mime_type: string | null
          ocr_extracted: Json | null
          ocr_review_status: string
          user_id: string
        }
        Insert: {
          created_at?: string
          expense_id: string
          file_name?: string | null
          id?: string
          media_asset_id?: string | null
          mime_type?: string | null
          ocr_extracted?: Json | null
          ocr_review_status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          expense_id?: string
          file_name?: string | null
          id?: string
          media_asset_id?: string | null
          mime_type?: string | null
          ocr_extracted?: Json | null
          ocr_review_status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "expense_receipts_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: true
            referencedRelation: "expenses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_receipts_media_asset_id_fkey"
            columns: ["media_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number
          category_id: string | null
          created_at: string
          currency: string
          expense_date: string
          funding_source_id: string | null
          id: string
          notes: string | null
          title: string
          updated_at: string
          user_id: string
          verification_status: string
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          amount: number
          category_id?: string | null
          created_at?: string
          currency?: string
          expense_date: string
          funding_source_id?: string | null
          id?: string
          notes?: string | null
          title: string
          updated_at?: string
          user_id: string
          verification_status?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          amount?: number
          category_id?: string | null
          created_at?: string
          currency?: string
          expense_date?: string
          funding_source_id?: string | null
          id?: string
          notes?: string | null
          title?: string
          updated_at?: string
          user_id?: string
          verification_status?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expenses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "expense_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_funding_source_id_fkey"
            columns: ["funding_source_id"]
            isOneToOne: false
            referencedRelation: "funding_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      faculties: {
        Row: {
          code: string | null
          created_at: string
          id: string
          institution_id: string
          name: string
          status: string
          updated_at: string
        }
        Insert: {
          code?: string | null
          created_at?: string
          id?: string
          institution_id: string
          name: string
          status?: string
          updated_at?: string
        }
        Update: {
          code?: string | null
          created_at?: string
          id?: string
          institution_id?: string
          name?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "faculties_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_repost_events: {
        Row: {
          created_at: string
          id: string
          post_id: string
          repost_id: string
          reposter_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          repost_id: string
          reposter_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          repost_id?: string
          reposter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_repost_events_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_repost_events_repost_id_fkey"
            columns: ["repost_id"]
            isOneToOne: false
            referencedRelation: "post_reposts"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_reports: {
        Row: {
          created_at: string
          id: string
          snapshot: Json
          title: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          snapshot: Json
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          snapshot?: Json
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      finance_share_access_events: {
        Row: {
          accessed_at: string
          client_hint: string | null
          id: string
          share_link_id: string
        }
        Insert: {
          accessed_at?: string
          client_hint?: string | null
          id?: string
          share_link_id: string
        }
        Update: {
          accessed_at?: string
          client_hint?: string | null
          id?: string
          share_link_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_share_access_events_share_link_id_fkey"
            columns: ["share_link_id"]
            isOneToOne: false
            referencedRelation: "finance_share_links"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_share_links: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          label: string | null
          report_id: string
          revoked_at: string | null
          token_hash: string
          user_id: string
        }
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          label?: string | null
          report_id: string
          revoked_at?: string | null
          token_hash: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          label?: string | null
          report_id?: string
          revoked_at?: string | null
          token_hash?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_share_links_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "finance_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      follows: {
        Row: {
          created_at: string | null
          follower_id: string
          following_id: string
          id: string
        }
        Insert: {
          created_at?: string | null
          follower_id: string
          following_id: string
          id?: string
        }
        Update: {
          created_at?: string | null
          follower_id?: string
          following_id?: string
          id?: string
        }
        Relationships: []
      }
      friend_requests: {
        Row: {
          created_at: string | null
          id: string
          receiver_id: string
          sender_id: string
          status: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          receiver_id: string
          sender_id: string
          status?: string
        }
        Update: {
          created_at?: string | null
          id?: string
          receiver_id?: string
          sender_id?: string
          status?: string
        }
        Relationships: []
      }
      friendships: {
        Row: {
          created_at: string | null
          id: string
          user_a: string
          user_b: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          user_a: string
          user_b: string
        }
        Update: {
          created_at?: string | null
          id?: string
          user_a?: string
          user_b?: string
        }
        Relationships: []
      }
      funding_sources: {
        Row: {
          amount: number | null
          created_at: string
          id: string
          name: string
          notes: string | null
          source_type: string
          updated_at: string
          user_id: string
        }
        Insert: {
          amount?: number | null
          created_at?: string
          id?: string
          name: string
          notes?: string | null
          source_type?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number | null
          created_at?: string
          id?: string
          name?: string
          notes?: string | null
          source_type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      goals: {
        Row: {
          course_offering_id: string | null
          created_at: string | null
          current_value: number | null
          deadline: string | null
          id: string
          target_value: number | null
          title: string
          unit: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          course_offering_id?: string | null
          created_at?: string | null
          current_value?: number | null
          deadline?: string | null
          id?: string
          target_value?: number | null
          title: string
          unit?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          course_offering_id?: string | null
          created_at?: string | null
          current_value?: number | null
          deadline?: string | null
          id?: string
          target_value?: number | null
          title?: string
          unit?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "goals_course_offering_id_fkey"
            columns: ["course_offering_id"]
            isOneToOne: false
            referencedRelation: "course_offerings"
            referencedColumns: ["id"]
          },
        ]
      }
      grading_scale_bands: {
        Row: {
          created_at: string
          grade_points: number
          grading_scale_id: string
          id: string
          letter_grade: string
          max_score: number
          min_score: number
        }
        Insert: {
          created_at?: string
          grade_points: number
          grading_scale_id: string
          id?: string
          letter_grade: string
          max_score: number
          min_score: number
        }
        Update: {
          created_at?: string
          grade_points?: number
          grading_scale_id?: string
          id?: string
          letter_grade?: string
          max_score?: number
          min_score?: number
        }
        Relationships: [
          {
            foreignKeyName: "grading_scale_bands_grading_scale_id_fkey"
            columns: ["grading_scale_id"]
            isOneToOne: false
            referencedRelation: "grading_scales"
            referencedColumns: ["id"]
          },
        ]
      }
      grading_scales: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          institution_id: string | null
          is_system: boolean
          max_grade_points: number
          name: string
          slug: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          institution_id?: string | null
          is_system?: boolean
          max_grade_points: number
          name: string
          slug: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          institution_id?: string | null
          is_system?: boolean
          max_grade_points?: number
          name?: string
          slug?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "grading_scales_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      institution_requests: {
        Row: {
          city: string | null
          country_code: string
          created_at: string
          domain: string | null
          evidence_media_id: string | null
          id: string
          matched_institution_id: string | null
          proposed_name: string
          requester_id: string
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
        }
        Insert: {
          city?: string | null
          country_code: string
          created_at?: string
          domain?: string | null
          evidence_media_id?: string | null
          id?: string
          matched_institution_id?: string | null
          proposed_name: string
          requester_id: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          city?: string | null
          country_code?: string
          created_at?: string
          domain?: string | null
          evidence_media_id?: string | null
          id?: string
          matched_institution_id?: string | null
          proposed_name?: string
          requester_id?: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "institution_requests_evidence_media_id_fkey"
            columns: ["evidence_media_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "institution_requests_matched_institution_id_fkey"
            columns: ["matched_institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      institutions: {
        Row: {
          city: string | null
          country_code: string
          created_at: string
          created_by: string | null
          domain: string | null
          id: string
          metadata: Json
          name: string
          normalized_name: string
          status: string
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          city?: string | null
          country_code: string
          created_at?: string
          created_by?: string | null
          domain?: string | null
          id?: string
          metadata?: Json
          name: string
          normalized_name: string
          status?: string
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          city?: string | null
          country_code?: string
          created_at?: string
          created_by?: string | null
          domain?: string | null
          id?: string
          metadata?: Json
          name?: string
          normalized_name?: string
          status?: string
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: []
      }
      levels: {
        Row: {
          created_at: string
          id: string
          institution_id: string
          name: string
          ordinal: number
          programme_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          institution_id: string
          name: string
          ordinal: number
          programme_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          institution_id?: string
          name?: string
          ordinal?: number
          programme_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "levels_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "levels_programme_scope_fkey"
            columns: ["programme_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "institution_id"]
          },
        ]
      }
      media_assets: {
        Row: {
          bucket: string | null
          cloudinary_public_id: string | null
          conversation_id: string | null
          created_at: string
          duration: number | null
          file_size: number | null
          format: string | null
          height: number | null
          id: string
          media_type: string
          metadata: Json
          mime_type: string | null
          moderation_status: string
          original_filename: string | null
          provider: string
          purpose: string
          secure_url: string | null
          status: string
          storage_path: string | null
          thumbnail_url: string | null
          updated_at: string
          user_id: string
          width: number | null
        }
        Insert: {
          bucket?: string | null
          cloudinary_public_id?: string | null
          conversation_id?: string | null
          created_at?: string
          duration?: number | null
          file_size?: number | null
          format?: string | null
          height?: number | null
          id?: string
          media_type: string
          metadata?: Json
          mime_type?: string | null
          moderation_status?: string
          original_filename?: string | null
          provider: string
          purpose: string
          secure_url?: string | null
          status?: string
          storage_path?: string | null
          thumbnail_url?: string | null
          updated_at?: string
          user_id: string
          width?: number | null
        }
        Update: {
          bucket?: string | null
          cloudinary_public_id?: string | null
          conversation_id?: string | null
          created_at?: string
          duration?: number | null
          file_size?: number | null
          format?: string | null
          height?: number | null
          id?: string
          media_type?: string
          metadata?: Json
          mime_type?: string | null
          moderation_status?: string
          original_filename?: string | null
          provider?: string
          purpose?: string
          secure_url?: string | null
          status?: string
          storage_path?: string | null
          thumbnail_url?: string | null
          updated_at?: string
          user_id?: string
          width?: number | null
        }
        Relationships: []
      }
      media_moderation_events: {
        Row: {
          actor_id: string | null
          created_at: string
          event_type: string
          id: string
          media_asset_id: string
          metadata: Json
          reason: string | null
        }
        Insert: {
          actor_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          media_asset_id: string
          metadata?: Json
          reason?: string | null
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          media_asset_id?: string
          metadata?: Json
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "media_moderation_events_media_asset_id_fkey"
            columns: ["media_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      message_media: {
        Row: {
          created_at: string | null
          duration_ms: number | null
          file_name: string | null
          file_size: number | null
          id: string
          media_asset_id: string | null
          media_type: string
          media_url: string
          message_id: string
        }
        Insert: {
          created_at?: string | null
          duration_ms?: number | null
          file_name?: string | null
          file_size?: number | null
          id?: string
          media_asset_id?: string | null
          media_type?: string
          media_url: string
          message_id: string
        }
        Update: {
          created_at?: string | null
          duration_ms?: number | null
          file_name?: string | null
          file_size?: number | null
          id?: string
          media_asset_id?: string | null
          media_type?: string
          media_url?: string
          message_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_media_media_asset_id_fkey"
            columns: ["media_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_media_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      message_reactions: {
        Row: {
          created_at: string | null
          emoji: string
          id: string
          message_id: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          emoji: string
          id?: string
          message_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          emoji?: string
          id?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      message_receipts: {
        Row: {
          delivered_at: string | null
          id: string
          message_id: string
          read_at: string | null
          user_id: string
        }
        Insert: {
          delivered_at?: string | null
          id?: string
          message_id: string
          read_at?: string | null
          user_id: string
        }
        Update: {
          delivered_at?: string | null
          id?: string
          message_id?: string
          read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_receipts_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      message_stars: {
        Row: {
          created_at: string
          id: string
          message_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          message_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_stars_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      message_user_deletions: {
        Row: {
          deleted_at: string
          id: string
          message_id: string
          user_id: string
        }
        Insert: {
          deleted_at?: string
          id?: string
          message_id: string
          user_id: string
        }
        Update: {
          deleted_at?: string
          id?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_user_deletions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          content: string | null
          conversation_id: string
          created_at: string | null
          deleted_at: string | null
          deleted_for_everyone: boolean
          delivery_status: string
          edited_at: string | null
          forward_from_id: string | null
          id: string
          message_type: string
          reply_to_id: string | null
          sender_id: string
          updated_at: string | null
        }
        Insert: {
          content?: string | null
          conversation_id: string
          created_at?: string | null
          deleted_at?: string | null
          deleted_for_everyone?: boolean
          delivery_status?: string
          edited_at?: string | null
          forward_from_id?: string | null
          id?: string
          message_type?: string
          reply_to_id?: string | null
          sender_id: string
          updated_at?: string | null
        }
        Update: {
          content?: string | null
          conversation_id?: string
          created_at?: string | null
          deleted_at?: string | null
          deleted_for_everyone?: boolean
          delivery_status?: string
          edited_at?: string | null
          forward_from_id?: string | null
          id?: string
          message_type?: string
          reply_to_id?: string | null
          sender_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_forward_from_id_fkey"
            columns: ["forward_from_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      moderation_queue: {
        Row: {
          assigned_to: string | null
          content_id: string | null
          content_type: string
          created_at: string | null
          id: string
          reason: string
          report_id: string | null
          reporter_id: string | null
          resolution_notes: string | null
          resolved_at: string | null
          status: string
        }
        Insert: {
          assigned_to?: string | null
          content_id?: string | null
          content_type: string
          created_at?: string | null
          id?: string
          reason: string
          report_id?: string | null
          reporter_id?: string | null
          resolution_notes?: string | null
          resolved_at?: string | null
          status?: string
        }
        Update: {
          assigned_to?: string | null
          content_id?: string | null
          content_type?: string
          created_at?: string | null
          id?: string
          reason?: string
          report_id?: string | null
          reporter_id?: string | null
          resolution_notes?: string | null
          resolved_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "moderation_queue_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id"]
          },
        ]
      }
      muted_users: {
        Row: {
          created_at: string | null
          id: string
          muted_id: string
          muter_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          muted_id: string
          muter_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          muted_id?: string
          muter_id?: string
        }
        Relationships: []
      }
      notes: {
        Row: {
          content: string | null
          course_id: string | null
          course_offering_id: string | null
          created_at: string | null
          id: string
          is_favourite: boolean | null
          is_pinned: boolean | null
          title: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          content?: string | null
          course_id?: string | null
          course_offering_id?: string | null
          created_at?: string | null
          id?: string
          is_favourite?: boolean | null
          is_pinned?: boolean | null
          title: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          content?: string | null
          course_id?: string | null
          course_offering_id?: string | null
          created_at?: string | null
          id?: string
          is_favourite?: boolean | null
          is_pinned?: boolean | null
          title?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notes_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notes_course_offering_id_fkey"
            columns: ["course_offering_id"]
            isOneToOne: false
            referencedRelation: "course_offerings"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          chat_notifications: boolean | null
          chat_receipts_enabled: boolean
          community_notifications: boolean | null
          exam_reminders: boolean | null
          lecture_reminders: boolean | null
          likes_on_reposts_enabled: boolean
          push_enabled: boolean | null
          reposts_enabled: boolean
          social_notifications: boolean | null
          status_enabled: boolean
          task_reminders: boolean | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          chat_notifications?: boolean | null
          chat_receipts_enabled?: boolean
          community_notifications?: boolean | null
          exam_reminders?: boolean | null
          lecture_reminders?: boolean | null
          likes_on_reposts_enabled?: boolean
          push_enabled?: boolean | null
          reposts_enabled?: boolean
          social_notifications?: boolean | null
          status_enabled?: boolean
          task_reminders?: boolean | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          chat_notifications?: boolean | null
          chat_receipts_enabled?: boolean
          community_notifications?: boolean | null
          exam_reminders?: boolean | null
          lecture_reminders?: boolean | null
          likes_on_reposts_enabled?: boolean
          push_enabled?: boolean | null
          reposts_enabled?: boolean
          social_notifications?: boolean | null
          status_enabled?: boolean
          task_reminders?: boolean | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string
          created_at: string | null
          data: Json | null
          id: string
          read_at: string | null
          title: string
          type: string
          user_id: string
        }
        Insert: {
          body: string
          created_at?: string | null
          data?: Json | null
          id?: string
          read_at?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string | null
          data?: Json | null
          id?: string
          read_at?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      past_questions: {
        Row: {
          course_offering_id: string | null
          created_at: string
          exam_year: number | null
          id: string
          media_asset_id: string | null
          notes: string | null
          question_text: string | null
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          course_offering_id?: string | null
          created_at?: string
          exam_year?: number | null
          id?: string
          media_asset_id?: string | null
          notes?: string | null
          question_text?: string | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          course_offering_id?: string | null
          created_at?: string
          exam_year?: number | null
          id?: string
          media_asset_id?: string | null
          notes?: string | null
          question_text?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "past_questions_course_offering_id_fkey"
            columns: ["course_offering_id"]
            isOneToOne: false
            referencedRelation: "course_offerings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "past_questions_media_asset_id_fkey"
            columns: ["media_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      post_comment_likes: {
        Row: {
          comment_id: string
          created_at: string
          id: string
          user_id: string
        }
        Insert: {
          comment_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_comment_likes_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "post_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      post_comments: {
        Row: {
          content: string
          created_at: string | null
          id: string
          like_count: number
          parent_id: string | null
          post_id: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string | null
          id?: string
          like_count?: number
          parent_id?: string | null
          post_id: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string | null
          id?: string
          like_count?: number
          parent_id?: string | null
          post_id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "post_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      post_likes: {
        Row: {
          created_at: string | null
          id: string
          post_id: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_media: {
        Row: {
          created_at: string | null
          id: string
          media_asset_id: string | null
          media_type: string
          media_url: string
          post_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          media_asset_id?: string | null
          media_type?: string
          media_url: string
          post_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          media_asset_id?: string | null
          media_type?: string
          media_url?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_media_media_asset_id_fkey"
            columns: ["media_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_media_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_reposts: {
        Row: {
          caption: string | null
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        Insert: {
          caption?: string | null
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          caption?: string | null
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_reposts_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_sounds: {
        Row: {
          attribution_snapshot: Json | null
          created_at: string
          id: string
          original_volume: number
          post_id: string
          sound_id: string
          sound_volume: number
          trim_end_ms: number | null
          trim_start_ms: number
          video_offset_ms: number
        }
        Insert: {
          attribution_snapshot?: Json | null
          created_at?: string
          id?: string
          original_volume?: number
          post_id: string
          sound_id: string
          sound_volume?: number
          trim_end_ms?: number | null
          trim_start_ms?: number
          video_offset_ms?: number
        }
        Update: {
          attribution_snapshot?: Json | null
          created_at?: string
          id?: string
          original_volume?: number
          post_id?: string
          sound_id?: string
          sound_volume?: number
          trim_end_ms?: number | null
          trim_start_ms?: number
          video_offset_ms?: number
        }
        Relationships: [
          {
            foreignKeyName: "post_sounds_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: true
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_sounds_sound_id_fkey"
            columns: ["sound_id"]
            isOneToOne: false
            referencedRelation: "sounds"
            referencedColumns: ["id"]
          },
        ]
      }
      post_views: {
        Row: {
          created_at: string
          id: string
          post_id: string
          qualified: boolean
          session_id: string
          viewer_id: string | null
          watch_ms: number
        }
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          qualified?: boolean
          session_id: string
          viewer_id?: string | null
          watch_ms?: number
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          qualified?: boolean
          session_id?: string
          viewer_id?: string | null
          watch_ms?: number
        }
        Relationships: [
          {
            foreignKeyName: "post_views_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          comment_count: number
          community_id: string | null
          content: string | null
          course_id: string | null
          created_at: string | null
          id: string
          like_count: number
          processing_error: string | null
          processing_status: string | null
          updated_at: string | null
          user_id: string
          view_count: number
          visibility: string
        }
        Insert: {
          comment_count?: number
          community_id?: string | null
          content?: string | null
          course_id?: string | null
          created_at?: string | null
          id?: string
          like_count?: number
          processing_error?: string | null
          processing_status?: string | null
          updated_at?: string | null
          user_id: string
          view_count?: number
          visibility?: string
        }
        Update: {
          comment_count?: number
          community_id?: string | null
          content?: string | null
          course_id?: string | null
          created_at?: string | null
          id?: string
          like_count?: number
          processing_error?: string | null
          processing_status?: string | null
          updated_at?: string | null
          user_id?: string
          view_count?: number
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "posts_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      privacy_settings: {
        Row: {
          posts_visibility: string | null
          profile_visibility: string | null
          show_bio: boolean
          show_followers: boolean
          show_school: boolean
          updated_at: string | null
          user_id: string
        }
        Insert: {
          posts_visibility?: string | null
          profile_visibility?: string | null
          show_bio?: boolean
          show_followers?: boolean
          show_school?: boolean
          updated_at?: string | null
          user_id: string
        }
        Update: {
          posts_visibility?: string | null
          profile_visibility?: string | null
          show_bio?: boolean
          show_followers?: boolean
          show_school?: boolean
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      private_collections: {
        Row: {
          allowed_type: string
          created_at: string
          credential_hash: string
          credential_salt: string | null
          encrypted_name: string | null
          failed_attempts: number
          id: string
          kdf_params: Json
          key_salt: string
          lockout_until: string | null
          name: string
          unlock_method: string
          updated_at: string
          user_id: string
        }
        Insert: {
          allowed_type: string
          created_at?: string
          credential_hash: string
          credential_salt?: string | null
          encrypted_name?: string | null
          failed_attempts?: number
          id?: string
          kdf_params?: Json
          key_salt: string
          lockout_until?: string | null
          name: string
          unlock_method: string
          updated_at?: string
          user_id: string
        }
        Update: {
          allowed_type?: string
          created_at?: string
          credential_hash?: string
          credential_salt?: string | null
          encrypted_name?: string | null
          failed_attempts?: number
          id?: string
          kdf_params?: Json
          key_salt?: string
          lockout_until?: string | null
          name?: string
          unlock_method?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      private_items: {
        Row: {
          byte_size: number | null
          chunk_count: number | null
          collection_id: string | null
          created_at: string | null
          encrypted_content: string | null
          encrypted_metadata: string | null
          encrypted_title: string | null
          id: string
          media_asset_id: string | null
          mime_type: string | null
          storage_path: string | null
          title: string
          type: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          byte_size?: number | null
          chunk_count?: number | null
          collection_id?: string | null
          created_at?: string | null
          encrypted_content?: string | null
          encrypted_metadata?: string | null
          encrypted_title?: string | null
          id?: string
          media_asset_id?: string | null
          mime_type?: string | null
          storage_path?: string | null
          title?: string
          type: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          byte_size?: number | null
          chunk_count?: number | null
          collection_id?: string | null
          created_at?: string | null
          encrypted_content?: string | null
          encrypted_metadata?: string | null
          encrypted_title?: string | null
          id?: string
          media_asset_id?: string | null
          mime_type?: string | null
          storage_path?: string | null
          title?: string
          type?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "private_items_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "private_collections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "private_items_media_asset_id_fkey"
            columns: ["media_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_affiliations: {
        Row: {
          academic_session_id: string | null
          affiliation_type: string
          created_at: string
          department_id: string | null
          faculty_id: string | null
          id: string
          institution_id: string
          institution_identifier: string | null
          level_id: string | null
          programme_id: string | null
          semester_id: string | null
          status: string
          updated_at: string
          user_id: string
          valid_from: string | null
          valid_to: string | null
          verification_metadata: Json
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          academic_session_id?: string | null
          affiliation_type: string
          created_at?: string
          department_id?: string | null
          faculty_id?: string | null
          id?: string
          institution_id: string
          institution_identifier?: string | null
          level_id?: string | null
          programme_id?: string | null
          semester_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
          valid_from?: string | null
          valid_to?: string | null
          verification_metadata?: Json
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          academic_session_id?: string | null
          affiliation_type?: string
          created_at?: string
          department_id?: string | null
          faculty_id?: string | null
          id?: string
          institution_id?: string
          institution_identifier?: string | null
          level_id?: string | null
          programme_id?: string | null
          semester_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          valid_from?: string | null
          valid_to?: string | null
          verification_metadata?: Json
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profile_affiliations_department_scope_fkey"
            columns: ["department_id", "institution_id", "faculty_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id", "institution_id", "faculty_id"]
          },
          {
            foreignKeyName: "profile_affiliations_faculty_scope_fkey"
            columns: ["faculty_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "faculties"
            referencedColumns: ["id", "institution_id"]
          },
          {
            foreignKeyName: "profile_affiliations_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_affiliations_level_scope_fkey"
            columns: ["level_id", "institution_id", "programme_id"]
            isOneToOne: false
            referencedRelation: "levels"
            referencedColumns: ["id", "institution_id", "programme_id"]
          },
          {
            foreignKeyName: "profile_affiliations_programme_scope_fkey"
            columns: ["programme_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "institution_id"]
          },
          {
            foreignKeyName: "profile_affiliations_semester_scope_fkey"
            columns: ["semester_id", "institution_id", "academic_session_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id", "institution_id", "academic_session_id"]
          },
          {
            foreignKeyName: "profile_affiliations_session_scope_fkey"
            columns: ["academic_session_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "academic_sessions"
            referencedColumns: ["id", "institution_id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_status: string
          avatar_media_id: string | null
          avatar_url: string | null
          ban_reason: string | null
          banned_until: string | null
          banner_media_id: string | null
          banner_url: string | null
          bio: string | null
          course_level: string | null
          created_at: string | null
          department: string | null
          display_name: string | null
          email_hash: string | null
          id: string
          location: string | null
          phone: string | null
          phone_hash: string | null
          school_id: string | null
          updated_at: string | null
          username: string | null
          website: string | null
          welcome_sent_at: string | null
        }
        Insert: {
          account_status?: string
          avatar_media_id?: string | null
          avatar_url?: string | null
          ban_reason?: string | null
          banned_until?: string | null
          banner_media_id?: string | null
          banner_url?: string | null
          bio?: string | null
          course_level?: string | null
          created_at?: string | null
          department?: string | null
          display_name?: string | null
          email_hash?: string | null
          id: string
          location?: string | null
          phone?: string | null
          phone_hash?: string | null
          school_id?: string | null
          updated_at?: string | null
          username?: string | null
          website?: string | null
          welcome_sent_at?: string | null
        }
        Update: {
          account_status?: string
          avatar_media_id?: string | null
          avatar_url?: string | null
          ban_reason?: string | null
          banned_until?: string | null
          banner_media_id?: string | null
          banner_url?: string | null
          bio?: string | null
          course_level?: string | null
          created_at?: string | null
          department?: string | null
          display_name?: string | null
          email_hash?: string | null
          id?: string
          location?: string | null
          phone?: string | null
          phone_hash?: string | null
          school_id?: string | null
          updated_at?: string | null
          username?: string | null
          website?: string | null
          welcome_sent_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_avatar_media_id_fkey"
            columns: ["avatar_media_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_banner_media_id_fkey"
            columns: ["banner_media_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      programmes: {
        Row: {
          award_type: string | null
          code: string | null
          created_at: string
          department_id: string
          duration_years: number | null
          faculty_id: string
          id: string
          institution_id: string
          name: string
          status: string
          updated_at: string
        }
        Insert: {
          award_type?: string | null
          code?: string | null
          created_at?: string
          department_id: string
          duration_years?: number | null
          faculty_id: string
          id?: string
          institution_id: string
          name: string
          status?: string
          updated_at?: string
        }
        Update: {
          award_type?: string | null
          code?: string | null
          created_at?: string
          department_id?: string
          duration_years?: number | null
          faculty_id?: string
          id?: string
          institution_id?: string
          name?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "programmes_department_scope_fkey"
            columns: ["department_id", "institution_id", "faculty_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id", "institution_id", "faculty_id"]
          },
          {
            foreignKeyName: "programmes_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      push_tokens: {
        Row: {
          created_at: string | null
          id: string
          platform: string
          token: string
          token_type: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          platform: string
          token: string
          token_type?: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          platform?: string
          token?: string
          token_type?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          created_at: string | null
          details: string | null
          id: string
          reason: string
          reported_academic_discussion_id: string | null
          reported_comment_id: string | null
          reported_media_asset_id: string | null
          reported_message_id: string | null
          reported_post_id: string | null
          reported_user_id: string | null
          reporter_id: string
          status: string
        }
        Insert: {
          created_at?: string | null
          details?: string | null
          id?: string
          reason: string
          reported_academic_discussion_id?: string | null
          reported_comment_id?: string | null
          reported_media_asset_id?: string | null
          reported_message_id?: string | null
          reported_post_id?: string | null
          reported_user_id?: string | null
          reporter_id: string
          status?: string
        }
        Update: {
          created_at?: string | null
          details?: string | null
          id?: string
          reason?: string
          reported_academic_discussion_id?: string | null
          reported_comment_id?: string | null
          reported_media_asset_id?: string | null
          reported_message_id?: string | null
          reported_post_id?: string | null
          reported_user_id?: string | null
          reporter_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_reported_academic_discussion_id_fkey"
            columns: ["reported_academic_discussion_id"]
            isOneToOne: false
            referencedRelation: "academic_discussions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reported_comment_id_fkey"
            columns: ["reported_comment_id"]
            isOneToOne: false
            referencedRelation: "post_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reported_message_id_fkey"
            columns: ["reported_message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reported_post_id_fkey"
            columns: ["reported_post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      result_items: {
        Row: {
          course_code: string
          course_offering_id: string | null
          course_title: string
          created_at: string
          credit_units: number
          grade_points: number
          id: string
          institution_id: string
          letter_grade: string
          result_set_id: string
          score: number
          source_type: string
          verification_status: string
        }
        Insert: {
          course_code: string
          course_offering_id?: string | null
          course_title: string
          created_at?: string
          credit_units: number
          grade_points: number
          id?: string
          institution_id: string
          letter_grade: string
          result_set_id: string
          score: number
          source_type: string
          verification_status: string
        }
        Update: {
          course_code?: string
          course_offering_id?: string | null
          course_title?: string
          created_at?: string
          credit_units?: number
          grade_points?: number
          id?: string
          institution_id?: string
          letter_grade?: string
          result_set_id?: string
          score?: number
          source_type?: string
          verification_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "result_items_offering_scope_fkey"
            columns: ["course_offering_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "course_offerings"
            referencedColumns: ["id", "institution_id"]
          },
          {
            foreignKeyName: "result_items_result_set_scope_fkey"
            columns: [
              "result_set_id",
              "institution_id",
              "source_type",
              "verification_status",
            ]
            isOneToOne: false
            referencedRelation: "result_sets"
            referencedColumns: [
              "id",
              "institution_id",
              "source_type",
              "verification_status",
            ]
          },
        ]
      }
      result_reports: {
        Row: {
          created_at: string
          created_by: string
          id: string
          result_set_ids: string[]
          snapshot: Json
          user_id: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          result_set_ids: string[]
          snapshot: Json
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          result_set_ids?: string[]
          snapshot?: Json
          user_id?: string
        }
        Relationships: []
      }
      result_sets: {
        Row: {
          academic_session_id: string
          created_at: string
          created_by: string
          grading_scale_id: string
          id: string
          institution_id: string
          level_id: string
          programme_id: string
          semester_id: string
          source_type: string
          title: string
          updated_at: string
          user_id: string
          verification_status: string
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          academic_session_id: string
          created_at?: string
          created_by: string
          grading_scale_id: string
          id?: string
          institution_id: string
          level_id: string
          programme_id: string
          semester_id: string
          source_type: string
          title: string
          updated_at?: string
          user_id: string
          verification_status: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          academic_session_id?: string
          created_at?: string
          created_by?: string
          grading_scale_id?: string
          id?: string
          institution_id?: string
          level_id?: string
          programme_id?: string
          semester_id?: string
          source_type?: string
          title?: string
          updated_at?: string
          user_id?: string
          verification_status?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "result_sets_grading_scale_id_fkey"
            columns: ["grading_scale_id"]
            isOneToOne: false
            referencedRelation: "grading_scales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "result_sets_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "result_sets_level_scope_fkey"
            columns: ["level_id", "institution_id", "programme_id"]
            isOneToOne: false
            referencedRelation: "levels"
            referencedColumns: ["id", "institution_id", "programme_id"]
          },
          {
            foreignKeyName: "result_sets_programme_scope_fkey"
            columns: ["programme_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "institution_id"]
          },
          {
            foreignKeyName: "result_sets_semester_scope_fkey"
            columns: ["semester_id", "institution_id", "academic_session_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id", "institution_id", "academic_session_id"]
          },
          {
            foreignKeyName: "result_sets_session_scope_fkey"
            columns: ["academic_session_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "academic_sessions"
            referencedColumns: ["id", "institution_id"]
          },
        ]
      }
      revision_plans: {
        Row: {
          course_offering_id: string | null
          created_at: string
          id: string
          plan_notes: string | null
          status: string
          target_exam_at: string | null
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          course_offering_id?: string | null
          created_at?: string
          id?: string
          plan_notes?: string | null
          status?: string
          target_exam_at?: string | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          course_offering_id?: string | null
          created_at?: string
          id?: string
          plan_notes?: string | null
          status?: string
          target_exam_at?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "revision_plans_course_offering_id_fkey"
            columns: ["course_offering_id"]
            isOneToOne: false
            referencedRelation: "course_offerings"
            referencedColumns: ["id"]
          },
        ]
      }
      role_assignments: {
        Row: {
          course_offering_id: string | null
          created_at: string
          department_id: string | null
          expires_at: string | null
          faculty_id: string | null
          granted_at: string | null
          granted_by: string | null
          id: string
          institution_id: string | null
          programme_id: string | null
          role: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          course_offering_id?: string | null
          created_at?: string
          department_id?: string | null
          expires_at?: string | null
          faculty_id?: string | null
          granted_at?: string | null
          granted_by?: string | null
          id?: string
          institution_id?: string | null
          programme_id?: string | null
          role: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          course_offering_id?: string | null
          created_at?: string
          department_id?: string | null
          expires_at?: string | null
          faculty_id?: string | null
          granted_at?: string | null
          granted_by?: string | null
          id?: string
          institution_id?: string | null
          programme_id?: string | null
          role?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_assignments_department_scope_fkey"
            columns: ["department_id", "institution_id", "faculty_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id", "institution_id", "faculty_id"]
          },
          {
            foreignKeyName: "role_assignments_faculty_scope_fkey"
            columns: ["faculty_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "faculties"
            referencedColumns: ["id", "institution_id"]
          },
          {
            foreignKeyName: "role_assignments_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_assignments_offering_scope_fkey"
            columns: ["course_offering_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "course_offerings"
            referencedColumns: ["id", "institution_id"]
          },
          {
            foreignKeyName: "role_assignments_programme_scope_fkey"
            columns: ["programme_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "institution_id"]
          },
        ]
      }
      saved_posts: {
        Row: {
          created_at: string | null
          id: string
          post_id: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_posts_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduled_pushes: {
        Row: {
          body: string
          created_at: string | null
          fire_at: string
          id: string
          reference_id: string
          reference_type: string
          sent_at: string | null
          title: string
          user_id: string
        }
        Insert: {
          body: string
          created_at?: string | null
          fire_at: string
          id?: string
          reference_id: string
          reference_type: string
          sent_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string | null
          fire_at?: string
          id?: string
          reference_id?: string
          reference_type?: string
          sent_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      schools: {
        Row: {
          city: string | null
          country: string | null
          created_at: string | null
          id: string
          name: string
        }
        Insert: {
          city?: string | null
          country?: string | null
          created_at?: string | null
          id?: string
          name: string
        }
        Update: {
          city?: string | null
          country?: string | null
          created_at?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      security_settings: {
        Row: {
          app_lock_enabled: boolean
          auto_lock_seconds: number
          biometric_enabled: boolean
          biometric_login_enabled: boolean
          created_at: string | null
          failed_attempts: number
          kdf_params: Json
          lockout_until: string | null
          pattern_hash: string | null
          pin_hash: string | null
          private_trigger_config: Json
          private_trigger_type: string
          security_answer_hash: string | null
          security_question: string | null
          unlock_method: string
          updated_at: string | null
          user_id: string
          vault_enabled: boolean
        }
        Insert: {
          app_lock_enabled?: boolean
          auto_lock_seconds?: number
          biometric_enabled?: boolean
          biometric_login_enabled?: boolean
          created_at?: string | null
          failed_attempts?: number
          kdf_params?: Json
          lockout_until?: string | null
          pattern_hash?: string | null
          pin_hash?: string | null
          private_trigger_config?: Json
          private_trigger_type?: string
          security_answer_hash?: string | null
          security_question?: string | null
          unlock_method?: string
          updated_at?: string | null
          user_id: string
          vault_enabled?: boolean
        }
        Update: {
          app_lock_enabled?: boolean
          auto_lock_seconds?: number
          biometric_enabled?: boolean
          biometric_login_enabled?: boolean
          created_at?: string | null
          failed_attempts?: number
          kdf_params?: Json
          lockout_until?: string | null
          pattern_hash?: string | null
          pin_hash?: string | null
          private_trigger_config?: Json
          private_trigger_type?: string
          security_answer_hash?: string | null
          security_question?: string | null
          unlock_method?: string
          updated_at?: string | null
          user_id?: string
          vault_enabled?: boolean
        }
        Relationships: []
      }
      semesters: {
        Row: {
          academic_session_id: string
          created_at: string
          ends_on: string
          id: string
          institution_id: string
          name: string
          ordinal: number
          starts_on: string
          status: string
          updated_at: string
        }
        Insert: {
          academic_session_id: string
          created_at?: string
          ends_on: string
          id?: string
          institution_id: string
          name: string
          ordinal: number
          starts_on: string
          status?: string
          updated_at?: string
        }
        Update: {
          academic_session_id?: string
          created_at?: string
          ends_on?: string
          id?: string
          institution_id?: string
          name?: string
          ordinal?: number
          starts_on?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "semesters_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "semesters_session_scope_fkey"
            columns: ["academic_session_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "academic_sessions"
            referencedColumns: ["id", "institution_id"]
          },
        ]
      }
      sound_favorites: {
        Row: {
          created_at: string
          id: string
          sound_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          sound_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          sound_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sound_favorites_sound_id_fkey"
            columns: ["sound_id"]
            isOneToOne: false
            referencedRelation: "sounds"
            referencedColumns: ["id"]
          },
        ]
      }
      sounds: {
        Row: {
          artist: string | null
          attribution: string | null
          created_at: string
          description: string | null
          duration_ms: number | null
          id: string
          license_type: string | null
          media_asset_id: string
          moderation_status: string
          owner_id: string | null
          search_vector: unknown
          source_type: string
          title: string
          updated_at: string
          use_count: number
        }
        Insert: {
          artist?: string | null
          attribution?: string | null
          created_at?: string
          description?: string | null
          duration_ms?: number | null
          id?: string
          license_type?: string | null
          media_asset_id: string
          moderation_status?: string
          owner_id?: string | null
          search_vector?: unknown
          source_type?: string
          title: string
          updated_at?: string
          use_count?: number
        }
        Update: {
          artist?: string | null
          attribution?: string | null
          created_at?: string
          description?: string | null
          duration_ms?: number | null
          id?: string
          license_type?: string | null
          media_asset_id?: string
          moderation_status?: string
          owner_id?: string | null
          search_vector?: unknown
          source_type?: string
          title?: string
          updated_at?: string
          use_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "sounds_media_asset_id_fkey"
            columns: ["media_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      status_items: {
        Row: {
          background_color: string | null
          created_at: string
          duration_ms: number | null
          id: string
          item_type: string
          media_asset_id: string | null
          media_url: string | null
          sort_order: number
          status_update_id: string
          text_content: string | null
        }
        Insert: {
          background_color?: string | null
          created_at?: string
          duration_ms?: number | null
          id?: string
          item_type: string
          media_asset_id?: string | null
          media_url?: string | null
          sort_order?: number
          status_update_id: string
          text_content?: string | null
        }
        Update: {
          background_color?: string | null
          created_at?: string
          duration_ms?: number | null
          id?: string
          item_type?: string
          media_asset_id?: string | null
          media_url?: string | null
          sort_order?: number
          status_update_id?: string
          text_content?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "status_items_media_asset_id_fkey"
            columns: ["media_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "status_items_status_update_id_fkey"
            columns: ["status_update_id"]
            isOneToOne: false
            referencedRelation: "status_updates"
            referencedColumns: ["id"]
          },
        ]
      }
      status_mutes: {
        Row: {
          created_at: string
          muted_user_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          muted_user_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          muted_user_id?: string
          user_id?: string
        }
        Relationships: []
      }
      status_updates: {
        Row: {
          audience: string
          created_at: string
          expires_at: string
          id: string
          user_id: string
        }
        Insert: {
          audience?: string
          created_at?: string
          expires_at?: string
          id?: string
          user_id: string
        }
        Update: {
          audience?: string
          created_at?: string
          expires_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "status_updates_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      status_views: {
        Row: {
          id: string
          status_item_id: string
          viewed_at: string
          viewer_id: string
        }
        Insert: {
          id?: string
          status_item_id: string
          viewed_at?: string
          viewer_id: string
        }
        Update: {
          id?: string
          status_item_id?: string
          viewed_at?: string
          viewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "status_views_status_item_id_fkey"
            columns: ["status_item_id"]
            isOneToOne: false
            referencedRelation: "status_items"
            referencedColumns: ["id"]
          },
        ]
      }
      storage_usage: {
        Row: {
          plan_code: string
          total_bytes: number
          updated_at: string
          user_id: string
        }
        Insert: {
          plan_code?: string
          total_bytes?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          plan_code?: string
          total_bytes?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      student_assignment_state: {
        Row: {
          assignment_id: string
          completed_at: string | null
          created_at: string
          institution_id: string
          personal_notes: string | null
          reminder_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          assignment_id: string
          completed_at?: string | null
          created_at?: string
          institution_id: string
          personal_notes?: string | null
          reminder_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          assignment_id?: string
          completed_at?: string | null
          created_at?: string
          institution_id?: string
          personal_notes?: string | null
          reminder_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_assignment_state_assignment_fkey"
            columns: ["assignment_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "course_assignments"
            referencedColumns: ["id", "institution_id"]
          },
        ]
      }
      student_exam_state: {
        Row: {
          completed_at: string | null
          created_at: string
          exam_id: string
          institution_id: string
          personal_notes: string | null
          reminder_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          exam_id: string
          institution_id: string
          personal_notes?: string | null
          reminder_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          exam_id?: string
          institution_id?: string
          personal_notes?: string | null
          reminder_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_exam_state_exam_fkey"
            columns: ["exam_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "course_exams"
            referencedColumns: ["id", "institution_id"]
          },
        ]
      }
      study_sessions: {
        Row: {
          course_id: string | null
          course_offering_id: string | null
          created_at: string | null
          duration_seconds: number
          ended_at: string | null
          id: string
          started_at: string
          user_id: string
        }
        Insert: {
          course_id?: string | null
          course_offering_id?: string | null
          created_at?: string | null
          duration_seconds: number
          ended_at?: string | null
          id?: string
          started_at: string
          user_id: string
        }
        Update: {
          course_id?: string | null
          course_offering_id?: string | null
          created_at?: string | null
          duration_seconds?: number
          ended_at?: string | null
          id?: string
          started_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_sessions_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "study_sessions_course_offering_id_fkey"
            columns: ["course_offering_id"]
            isOneToOne: false
            referencedRelation: "course_offerings"
            referencedColumns: ["id"]
          },
        ]
      }
      system_secrets: {
        Row: {
          created_at: string
          name: string
          rotated_at: string | null
          secret: string
        }
        Insert: {
          created_at?: string
          name: string
          rotated_at?: string | null
          secret: string
        }
        Update: {
          created_at?: string
          name?: string
          rotated_at?: string | null
          secret?: string
        }
        Relationships: []
      }
      tasks: {
        Row: {
          course_id: string | null
          course_offering_id: string | null
          created_at: string | null
          description: string | null
          due_date: string | null
          id: string
          linked_assignment_id: string | null
          priority: string
          reminder_at: string | null
          status: string
          title: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          course_id?: string | null
          course_offering_id?: string | null
          created_at?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          linked_assignment_id?: string | null
          priority?: string
          reminder_at?: string | null
          status?: string
          title: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          course_id?: string | null
          course_offering_id?: string | null
          created_at?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          linked_assignment_id?: string | null
          priority?: string
          reminder_at?: string | null
          status?: string
          title?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_course_offering_id_fkey"
            columns: ["course_offering_id"]
            isOneToOne: false
            referencedRelation: "course_offerings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_linked_assignment_id_fkey"
            columns: ["linked_assignment_id"]
            isOneToOne: false
            referencedRelation: "course_assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      timetable_entries: {
        Row: {
          course_code: string | null
          course_id: string | null
          created_at: string | null
          day_of_week: number
          end_time: string
          id: string
          lecturer: string | null
          recurrence_end: string | null
          recurrence_rule: string | null
          reminder_minutes: number | null
          room: string | null
          source_confidence: number | null
          source_job_id: string | null
          start_time: string
          subject: string
          timetable_id: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          course_code?: string | null
          course_id?: string | null
          created_at?: string | null
          day_of_week: number
          end_time: string
          id?: string
          lecturer?: string | null
          recurrence_end?: string | null
          recurrence_rule?: string | null
          reminder_minutes?: number | null
          room?: string | null
          source_confidence?: number | null
          source_job_id?: string | null
          start_time: string
          subject: string
          timetable_id: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          course_code?: string | null
          course_id?: string | null
          created_at?: string | null
          day_of_week?: number
          end_time?: string
          id?: string
          lecturer?: string | null
          recurrence_end?: string | null
          recurrence_rule?: string | null
          reminder_minutes?: number | null
          room?: string | null
          source_confidence?: number | null
          source_job_id?: string | null
          start_time?: string
          subject?: string
          timetable_id?: string
          updated_at?: string | null
          user_id?: string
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
            foreignKeyName: "timetable_entries_source_job_id_fkey"
            columns: ["source_job_id"]
            isOneToOne: false
            referencedRelation: "timetable_ocr_jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timetable_entries_timetable_id_fkey"
            columns: ["timetable_id"]
            isOneToOne: false
            referencedRelation: "timetables"
            referencedColumns: ["id"]
          },
        ]
      }
      timetable_exceptions: {
        Row: {
          created_at: string | null
          entry_id: string
          exception_date: string
          id: string
          override_end: string | null
          override_room: string | null
          override_start: string | null
          type: string
        }
        Insert: {
          created_at?: string | null
          entry_id: string
          exception_date: string
          id?: string
          override_end?: string | null
          override_room?: string | null
          override_start?: string | null
          type: string
        }
        Update: {
          created_at?: string | null
          entry_id?: string
          exception_date?: string
          id?: string
          override_end?: string | null
          override_room?: string | null
          override_start?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "timetable_exceptions_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "timetable_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      timetable_ocr_jobs: {
        Row: {
          confirmed_at: string | null
          created_at: string
          error_code: string | null
          error_message: string | null
          extracted_entries: Json
          id: string
          media_asset_id: string
          overall_confidence: number | null
          provider: string | null
          raw_text: string | null
          reviewed_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          confirmed_at?: string | null
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          extracted_entries?: Json
          id?: string
          media_asset_id: string
          overall_confidence?: number | null
          provider?: string | null
          raw_text?: string | null
          reviewed_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          confirmed_at?: string | null
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          extracted_entries?: Json
          id?: string
          media_asset_id?: string
          overall_confidence?: number | null
          provider?: string | null
          raw_text?: string | null
          reviewed_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "timetable_ocr_jobs_media_asset_id_fkey"
            columns: ["media_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      timetables: {
        Row: {
          created_at: string | null
          id: string
          is_active: boolean | null
          semester_end: string
          semester_start: string
          source_job_id: string | null
          source_method: string | null
          timezone: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          semester_end: string
          semester_start: string
          source_job_id?: string | null
          source_method?: string | null
          timezone?: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          semester_end?: string
          semester_start?: string
          source_job_id?: string | null
          source_method?: string | null
          timezone?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "timetables_source_job_owner_fkey"
            columns: ["source_job_id", "user_id"]
            isOneToOne: false
            referencedRelation: "timetable_ocr_jobs"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      user_settings: {
        Row: {
          font_scale: string
          theme_mode: string | null
          theme_palette: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          font_scale?: string
          theme_mode?: string | null
          theme_palette?: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          font_scale?: string
          theme_mode?: string | null
          theme_palette?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      access_finance_share: { Args: { p_token: string }; Returns: Json }
      add_studly_admin: {
        Args: { p_email: string; p_permissions?: Json; p_role?: string }
        Returns: string
      }
      admin_enroll_student: {
        Args: { p_offering_id: string; p_user_id: string }
        Returns: {
          course_offering_id: string
          created_at: string
          ended_at: string | null
          enrolled_at: string | null
          enrollment_source: string
          id: string
          institution_id: string
          requested_at: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "course_enrollments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      archive_academic_announcement: {
        Args: { p_announcement_id: string }
        Returns: {
          author_id: string
          body: string
          category: string
          course_offering_id: string | null
          created_at: string
          department_id: string | null
          expires_at: string | null
          faculty_id: string | null
          id: string
          institution_id: string
          programme_id: string | null
          published_at: string
          scope_type: string
          status: string
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "academic_announcements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      archive_course_assignment: {
        Args: { p_assignment_id: string }
        Returns: {
          author_id: string
          course_offering_id: string
          created_at: string
          description: string | null
          due_at: string | null
          id: string
          institution_id: string
          published_at: string
          source_type: string
          status: string
          title: string
          updated_at: string
          verification_status: string
        }
        SetofOptions: {
          from: "*"
          to: "course_assignments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      archive_course_exam: {
        Args: { p_exam_id: string }
        Returns: {
          author_id: string
          course_offering_id: string
          created_at: string
          exam_at: string
          id: string
          institution_id: string
          location: string | null
          notes: string | null
          published_at: string
          source_type: string
          status: string
          title: string
          topics: string | null
          updated_at: string
          verification_status: string
        }
        SetofOptions: {
          from: "*"
          to: "course_exams"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      archive_course_notice: {
        Args: { p_notice_id: string }
        Returns: {
          author_id: string
          body: string
          course_offering_id: string
          created_at: string
          id: string
          institution_id: string
          status: string
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "course_notices"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      assert_storage_quota: { Args: { p_additional: number }; Returns: boolean }
      attempt_collection_unlock: {
        Args: { p_collection_id: string; p_derived_hash: string }
        Returns: Json
      }
      attempt_security_answer: { Args: { p_derived_hash: string }; Returns: Json }
      attempt_vault_unlock: {
        Args: { p_derived_hash: string; p_method: string }
        Returns: Json
      }
      assign_course_staff: {
        Args: { p_offering_id: string; p_staff_role: string; p_user_id: string }
        Returns: {
          assigned_at: string
          assigned_by: string
          course_offering_id: string
          ended_at: string | null
          id: string
          institution_id: string
          staff_role: string
          status: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "course_staff_assignments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      attach_receipt_to_expense: {
        Args: {
          p_expense_id: string
          p_file_name: string
          p_media_asset_id: string
          p_mime_type: string
          p_ocr_extracted?: Json
        }
        Returns: {
          created_at: string
          expense_id: string
          file_name: string | null
          id: string
          media_asset_id: string | null
          mime_type: string | null
          ocr_extracted: Json | null
          ocr_review_status: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "expense_receipts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      change_course_schedule: {
        Args: {
          p_body: string
          p_day_of_week: number
          p_end_time: string
          p_expires_at?: string
          p_media_asset_ids?: string[]
          p_meeting_id: string
          p_reason: string
          p_room: string
          p_start_time: string
          p_timezone: string
          p_title: string
        }
        Returns: {
          announcement_id: string
          changed_at: string
          changed_by: string
          course_meeting_id: string
          course_offering_id: string
          id: string
          institution_id: string
          new_values: Json
          old_values: Json
          reason: string
        }
        SetofOptions: {
          from: "*"
          to: "course_schedule_change_audit"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      confirm_timetable: {
        Args: {
          p_entries: Json
          p_ocr_job_id?: string
          p_semester_end: string
          p_semester_start: string
          p_source_method: string
          p_timezone: string
        }
        Returns: string
      }
      create_academic_discussion: {
        Args: { p_academic_space_id: string; p_body: string; p_title: string }
        Returns: {
          academic_space_id: string
          author_id: string
          body: string
          created_at: string
          id: string
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "academic_discussions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_private_collection: {
        Args: {
          p_allowed_type: string
          p_credential_hash: string
          p_encrypted_name: string
          p_kdf_params?: Json
          p_key_salt: string
          p_name: string
          p_unlock_method: string
        }
        Returns: {
          allowed_type: string
          created_at: string
          credential_hash: string
          credential_salt: string | null
          encrypted_name: string | null
          failed_attempts: number
          id: string
          kdf_params: Json
          key_salt: string
          lockout_until: string | null
          name: string
          unlock_method: string
          updated_at: string
          user_id: string
        }
      }
      create_course_join_code: {
        Args: {
          p_expires_at: string
          p_max_uses?: number
          p_offering_id: string
        }
        Returns: string
      }
      create_expense: {
        Args: {
          p_amount: number
          p_category_id: string
          p_currency: string
          p_expense_date: string
          p_funding_source_id: string
          p_notes?: string
          p_title: string
        }
        Returns: {
          amount: number
          category_id: string | null
          created_at: string
          currency: string
          expense_date: string
          funding_source_id: string | null
          id: string
          notes: string | null
          title: string
          updated_at: string
          user_id: string
          verification_status: string
          verified_at: string | null
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "expenses"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_expense_category: {
        Args: { p_color?: string; p_name: string }
        Returns: {
          color: string | null
          created_at: string
          id: string
          name: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "expense_categories"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_finance_report: {
        Args: { p_title: string }
        Returns: {
          created_at: string
          id: string
          snapshot: Json
          title: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "finance_reports"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_finance_share_link: {
        Args: { p_expires_at: string; p_label: string; p_report_id: string }
        Returns: {
          expires_at: string
          share_link_id: string
          token: string
        }[]
      }
      create_funding_source: {
        Args: {
          p_amount?: number
          p_name: string
          p_notes?: string
          p_source_type?: string
        }
        Returns: {
          amount: number | null
          created_at: string
          id: string
          name: string
          notes: string | null
          source_type: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "funding_sources"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_result_report: {
        Args: { p_result_set_ids?: string[] }
        Returns: {
          created_at: string
          created_by: string
          id: string
          result_set_ids: string[]
          snapshot: Json
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "result_reports"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_student_milestone: {
        Args: {
          p_academic_session_id: string
          p_achieved_on: string
          p_description: string
          p_institution_id: string
          p_level_id: string
          p_milestone_type: string
          p_programme_id: string
          p_semester_id: string
          p_title: string
        }
        Returns: {
          academic_session_id: string
          achieved_on: string
          created_at: string
          created_by: string
          description: string | null
          id: string
          institution_id: string
          level_id: string
          milestone_type: string
          programme_id: string
          semester_id: string
          source_type: string
          title: string
          updated_at: string
          user_id: string
          verification_status: string
          verified_at: string | null
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "academic_milestones"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_student_progression: {
        Args: {
          p_academic_session_id: string
          p_completed_on?: string
          p_institution_id: string
          p_level_id: string
          p_notes?: string
          p_programme_id: string
          p_progression_status: string
          p_semester_id: string
          p_started_on?: string
        }
        Returns: {
          academic_session_id: string
          completed_on: string | null
          created_at: string
          created_by: string
          id: string
          institution_id: string
          level_id: string
          notes: string | null
          programme_id: string
          progression_status: string
          semester_id: string
          source_type: string
          started_on: string | null
          updated_at: string
          user_id: string
          verification_status: string
          verified_at: string | null
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "academic_progressions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_student_result_set: {
        Args: {
          p_academic_session_id: string
          p_grading_scale_id: string
          p_institution_id: string
          p_items: Json
          p_level_id: string
          p_programme_id: string
          p_semester_id: string
          p_title: string
        }
        Returns: {
          academic_session_id: string
          created_at: string
          created_by: string
          grading_scale_id: string
          id: string
          institution_id: string
          level_id: string
          programme_id: string
          semester_id: string
          source_type: string
          title: string
          updated_at: string
          user_id: string
          verification_status: string
          verified_at: string | null
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "result_sets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      delete_expense: { Args: { p_expense_id: string }; Returns: undefined }
      delete_expense_category: {
        Args: { p_expense_category_id: string }
        Returns: undefined
      }
      delete_funding_source: {
        Args: { p_funding_source_id: string }
        Returns: undefined
      }
      delete_own_account: { Args: never; Returns: undefined }
      delete_private_collection: {
        Args: { p_collection_id: string }
        Returns: undefined
      }
      delete_student_milestone: {
        Args: { p_milestone_id: string }
        Returns: undefined
      }
      delete_student_progression: {
        Args: { p_progression_id: string }
        Returns: undefined
      }
      delete_student_result_set: {
        Args: { p_result_set_id: string }
        Returns: undefined
      }
      end_course_staff_assignment: {
        Args: { p_assignment_id: string }
        Returns: {
          assigned_at: string
          assigned_by: string
          course_offering_id: string
          ended_at: string | null
          id: string
          institution_id: string
          staff_role: string
          status: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "course_staff_assignments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      find_or_create_school: {
        Args: { p_city?: string; p_country?: string; p_name: string }
        Returns: string
      }
      get_conversation_summaries: {
        Args: { p_user_id?: string }
        Returns: {
          conversation_id: string
          draft_text: string
          is_archived: boolean
          is_muted: boolean
          is_pinned: boolean
          last_message_at: string
          last_message_content: string
          last_message_id: string
          last_message_sender_id: string
          last_message_type: string
          unread_count: number
        }[]
      }
      get_directory_profiles: {
        Args: { p_ids?: string[] }
        Returns: {
          account_status: string
          avatar_url: string
          bio: string
          course_level: string
          department: string
          display_name: string
          id: string
          school_id: string
          schools: Json
          username: string
        }[]
      }
      get_finance_summary: { Args: never; Returns: Json }
      get_my_academic_spaces: { Args: never; Returns: Json[] }
      get_my_academic_summary: { Args: never; Returns: Json }
      get_my_security_settings: { Args: never; Returns: Json }
      get_or_create_course_conversation: {
        Args: { p_course_offering_id: string }
        Returns: string
      }
      get_or_create_direct_conversation: {
        Args: { user_a: string; user_b: string }
        Returns: string
      }
      get_profile_field_visibility: {
        Args: { target_user_id: string }
        Returns: Json
      }
      grant_scoped_admin_role: {
        Args: {
          p_department_id?: string
          p_faculty_id?: string
          p_institution_id: string
          p_role: string
          p_user_id: string
        }
        Returns: string
      }
      has_academic_role: {
        Args: {
          required_roles: string[]
          target_course_offering_id?: string
          target_department_id?: string
          target_faculty_id?: string
          target_institution_id?: string
          target_programme_id?: string
        }
        Returns: boolean
      }
      is_conversation_member: {
        Args: { conv_id: string; uid: string }
        Returns: boolean
      }
      is_studly_admin: { Args: never; Returns: boolean }
      is_studly_super_admin: { Args: never; Returns: boolean }
      is_username_taken: {
        Args: { p_exclude_user_id?: string; p_username: string }
        Returns: boolean
      }
      join_academic_space: {
        Args: { p_academic_space_id: string }
        Returns: {
          academic_space_id: string
          id: string
          joined_at: string
          role: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "academic_space_memberships"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      list_my_managed_offerings: {
        Args: never
        Returns: {
          academic_session_id: string
          capacity: number | null
          course_id: string
          created_at: string
          id: string
          institution_id: string
          join_policy: string
          level_id: string
          programme_id: string
          section: string
          semester_id: string
          status: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "course_offerings"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      lookup_grade: {
        Args: { p_grading_scale_id: string; p_score: number }
        Returns: {
          grade_points: number
          letter_grade: string
        }[]
      }
      lookup_user_id_by_email: { Args: { p_email: string }; Returns: string }
      mark_messages_read: {
        Args: { p_conversation_id: string }
        Returns: undefined
      }
      match_contact_hashes: {
        Args: { p_hashes: string[] }
        Returns: {
          avatar_url: string
          bio: string
          course_level: string
          department: string
          display_name: string
          id: string
          location: string
          reason: string
          school_id: string
          score: number
          username: string
        }[]
      }
      notify_all_users: {
        Args: { p_body: string; p_data?: Json; p_title: string; p_type: string }
        Returns: number
      }
      publish_academic_announcement: {
        Args: {
          p_body: string
          p_category?: string
          p_expires_at?: string
          p_institution_id: string
          p_media_asset_ids?: string[]
          p_scope_id: string
          p_scope_type: string
          p_title: string
        }
        Returns: {
          author_id: string
          body: string
          category: string
          course_offering_id: string | null
          created_at: string
          department_id: string | null
          expires_at: string | null
          faculty_id: string | null
          id: string
          institution_id: string
          programme_id: string | null
          published_at: string
          scope_type: string
          status: string
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "academic_announcements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      publish_course_assignment: {
        Args: {
          p_description?: string
          p_due_at?: string
          p_media_asset_ids?: string[]
          p_offering_id: string
          p_title: string
        }
        Returns: {
          author_id: string
          course_offering_id: string
          created_at: string
          description: string | null
          due_at: string | null
          id: string
          institution_id: string
          published_at: string
          source_type: string
          status: string
          title: string
          updated_at: string
          verification_status: string
        }
        SetofOptions: {
          from: "*"
          to: "course_assignments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      publish_course_exam: {
        Args: {
          p_exam_at: string
          p_location?: string
          p_notes?: string
          p_offering_id: string
          p_title: string
          p_topics?: string
        }
        Returns: {
          author_id: string
          course_offering_id: string
          created_at: string
          exam_at: string
          id: string
          institution_id: string
          location: string | null
          notes: string | null
          published_at: string
          source_type: string
          status: string
          title: string
          topics: string | null
          updated_at: string
          verification_status: string
        }
        SetofOptions: {
          from: "*"
          to: "course_exams"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      publish_course_notice: {
        Args: { p_body: string; p_offering_id: string; p_title: string }
        Returns: {
          author_id: string
          body: string
          course_offering_id: string
          created_at: string
          id: string
          institution_id: string
          status: string
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "course_notices"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      publish_verified_milestone: {
        Args: {
          p_academic_session_id: string
          p_achieved_on: string
          p_description: string
          p_institution_id: string
          p_level_id: string
          p_milestone_type: string
          p_programme_id: string
          p_semester_id: string
          p_target_user_id: string
          p_title: string
        }
        Returns: {
          academic_session_id: string
          achieved_on: string
          created_at: string
          created_by: string
          description: string | null
          id: string
          institution_id: string
          level_id: string
          milestone_type: string
          programme_id: string
          semester_id: string
          source_type: string
          title: string
          updated_at: string
          user_id: string
          verification_status: string
          verified_at: string | null
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "academic_milestones"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      publish_verified_progression: {
        Args: {
          p_academic_session_id: string
          p_completed_on?: string
          p_institution_id: string
          p_level_id: string
          p_notes?: string
          p_programme_id: string
          p_progression_status: string
          p_semester_id: string
          p_started_on?: string
          p_target_user_id: string
        }
        Returns: {
          academic_session_id: string
          completed_on: string | null
          created_at: string
          created_by: string
          id: string
          institution_id: string
          level_id: string
          notes: string | null
          programme_id: string
          progression_status: string
          semester_id: string
          source_type: string
          started_on: string | null
          updated_at: string
          user_id: string
          verification_status: string
          verified_at: string | null
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "academic_progressions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      publish_verified_result_set: {
        Args: {
          p_academic_session_id: string
          p_grading_scale_id: string
          p_institution_id: string
          p_items: Json
          p_level_id: string
          p_programme_id: string
          p_semester_id: string
          p_target_user_id: string
          p_title: string
        }
        Returns: {
          academic_session_id: string
          created_at: string
          created_by: string
          grading_scale_id: string
          id: string
          institution_id: string
          level_id: string
          programme_id: string
          semester_id: string
          source_type: string
          title: string
          updated_at: string
          user_id: string
          verification_status: string
          verified_at: string | null
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "result_sets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      record_qualified_post_view: {
        Args: { p_post_id: string; p_session_id: string; p_watch_ms?: number }
        Returns: Json
      }
      redeem_course_join_code: {
        Args: { p_code: string }
        Returns: {
          course_offering_id: string
          created_at: string
          ended_at: string | null
          enrolled_at: string | null
          enrollment_source: string
          id: string
          institution_id: string
          requested_at: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "course_enrollments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      request_affiliation: {
        Args: {
          p_affiliation_type: string
          p_institution_id: string
          p_institution_identifier?: string
        }
        Returns: string
      }
      request_course_enrollment: {
        Args: { p_offering_id: string }
        Returns: {
          course_offering_id: string
          created_at: string
          ended_at: string | null
          enrolled_at: string | null
          enrollment_source: string
          id: string
          institution_id: string
          requested_at: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "course_enrollments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      review_affiliation: {
        Args: {
          p_affiliation_id: string
          p_decision: string
          p_review_notes?: string
        }
        Returns: {
          academic_session_id: string | null
          affiliation_type: string
          created_at: string
          department_id: string | null
          faculty_id: string | null
          id: string
          institution_id: string
          institution_identifier: string | null
          level_id: string | null
          programme_id: string | null
          semester_id: string | null
          status: string
          updated_at: string
          user_id: string
          valid_from: string | null
          valid_to: string | null
          verification_metadata: Json
          verified_at: string | null
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "profile_affiliations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      review_course_enrollment: {
        Args: { p_decision: string; p_enrollment_id: string }
        Returns: {
          course_offering_id: string
          created_at: string
          ended_at: string | null
          enrolled_at: string | null
          enrollment_source: string
          id: string
          institution_id: string
          requested_at: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "course_enrollments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      review_expense_receipt: {
        Args: {
          p_ocr_extracted?: Json
          p_receipt_id: string
          p_review_status: string
        }
        Returns: {
          created_at: string
          expense_id: string
          file_name: string | null
          id: string
          media_asset_id: string | null
          mime_type: string | null
          ocr_extracted: Json | null
          ocr_review_status: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "expense_receipts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      review_institution_request: {
        Args: {
          p_decision: string
          p_grant_requester_admin?: boolean
          p_request_id: string
          p_review_notes?: string
        }
        Returns: {
          city: string | null
          country_code: string
          created_at: string
          domain: string | null
          evidence_media_id: string | null
          id: string
          matched_institution_id: string | null
          proposed_name: string
          requester_id: string
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "institution_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      review_timetable_ocr_job: {
        Args: { p_entries: Json; p_job_id: string }
        Returns: {
          confirmed_at: string | null
          created_at: string
          error_code: string | null
          error_message: string | null
          extracted_entries: Json
          id: string
          media_asset_id: string
          overall_confidence: number | null
          provider: string | null
          raw_text: string | null
          reviewed_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "timetable_ocr_jobs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      revoke_course_join_code: {
        Args: { p_code_id: string }
        Returns: {
          code_hash: string
          code_hint: string
          course_offering_id: string
          created_at: string
          created_by: string
          expires_at: string
          id: string
          institution_id: string
          max_uses: number | null
          revoked_at: string | null
          status: string
          use_count: number
        }
        SetofOptions: {
          from: "*"
          to: "course_join_codes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      revoke_finance_share_link: {
        Args: { p_share_link_id: string }
        Returns: {
          created_at: string
          expires_at: string
          id: string
          label: string | null
          report_id: string
          revoked_at: string | null
          token_hash: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "finance_share_links"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reset_vault_credentials_with_answer: {
        Args: {
          p_answer_derived_hash: string
          p_credential_hash: string
          p_kdf_params?: Json
          p_method: string
        }
        Returns: Json
      }
      search_directory_profiles: {
        Args: { p_exclude_user_id?: string; p_limit?: number; p_query: string }
        Returns: {
          account_status: string
          avatar_url: string
          bio: string
          course_level: string
          department: string
          display_name: string
          id: string
          school_id: string
          schools: Json
          username: string
        }[]
      }
      send_chat_message: {
        Args: {
          p_content?: string
          p_conversation_id: string
          p_forward_from_id?: string
          p_message_type?: string
          p_reply_to_id?: string
        }
        Returns: string
      }
      set_vault_security_question: {
        Args: { p_answer_hash: string; p_question: string }
        Returns: Json
      }
      setup_vault_credentials: {
        Args: {
          p_credential_hash: string
          p_kdf_params?: Json
          p_method: string
          p_security_answer_hash: string
          p_security_question: string
        }
        Returns: Json
      }
      storage_quota_bytes: { Args: { p_plan: string }; Returns: number }
      submit_institution_request: {
        Args: {
          p_city?: string
          p_country_code: string
          p_domain?: string
          p_evidence_media_id?: string
          p_name: string
        }
        Returns: string
      }
      suggest_people: {
        Args: { p_limit?: number }
        Returns: {
          avatar_url: string
          bio: string
          course_level: string
          department: string
          display_name: string
          id: string
          location: string
          reason: string
          school_id: string
          score: number
          username: string
        }[]
      }
      toggle_post_repost: {
        Args: { p_caption?: string; p_post_id: string }
        Returns: Json
      }
      update_expense: {
        Args: {
          p_amount: number
          p_category_id: string
          p_currency: string
          p_expense_date: string
          p_expense_id: string
          p_funding_source_id: string
          p_notes?: string
          p_title: string
        }
        Returns: {
          amount: number
          category_id: string | null
          created_at: string
          currency: string
          expense_date: string
          funding_source_id: string | null
          id: string
          notes: string | null
          title: string
          updated_at: string
          user_id: string
          verification_status: string
          verified_at: string | null
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "expenses"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_expense_category: {
        Args: {
          p_color?: string
          p_expense_category_id: string
          p_name: string
        }
        Returns: {
          color: string | null
          created_at: string
          id: string
          name: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "expense_categories"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_funding_source: {
        Args: {
          p_amount?: number
          p_funding_source_id: string
          p_name: string
          p_notes?: string
          p_source_type?: string
        }
        Returns: {
          amount: number | null
          created_at: string
          id: string
          name: string
          notes: string | null
          source_type: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "funding_sources"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_security_preferences: {
        Args: {
          p_app_lock_enabled?: boolean
          p_auto_lock_seconds?: number
          p_biometric_enabled?: boolean
          p_biometric_login_enabled?: boolean
          p_private_trigger_config?: Json
          p_private_trigger_type?: string
        }
        Returns: Json
      }
      update_student_milestone: {
        Args: {
          p_achieved_on: string
          p_description: string
          p_milestone_id: string
          p_milestone_type: string
          p_title: string
        }
        Returns: {
          academic_session_id: string
          achieved_on: string
          created_at: string
          created_by: string
          description: string | null
          id: string
          institution_id: string
          level_id: string
          milestone_type: string
          programme_id: string
          semester_id: string
          source_type: string
          title: string
          updated_at: string
          user_id: string
          verification_status: string
          verified_at: string | null
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "academic_milestones"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_student_progression: {
        Args: {
          p_completed_on?: string
          p_notes?: string
          p_progression_id: string
          p_progression_status: string
          p_started_on?: string
        }
        Returns: {
          academic_session_id: string
          completed_on: string | null
          created_at: string
          created_by: string
          id: string
          institution_id: string
          level_id: string
          notes: string | null
          programme_id: string
          progression_status: string
          semester_id: string
          source_type: string
          started_on: string | null
          updated_at: string
          user_id: string
          verification_status: string
          verified_at: string | null
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "academic_progressions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_student_result_set: {
        Args: { p_items: Json; p_result_set_id: string; p_title: string }
        Returns: {
          academic_session_id: string
          created_at: string
          created_by: string
          grading_scale_id: string
          id: string
          institution_id: string
          level_id: string
          programme_id: string
          semester_id: string
          source_type: string
          title: string
          updated_at: string
          user_id: string
          verification_status: string
          verified_at: string | null
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "result_sets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_vault_credentials: {
        Args: {
          p_credential_hash: string
          p_kdf_params?: Json
          p_method: string
        }
        Returns: Json
      }
      upsert_student_assignment_state: {
        Args: {
          p_assignment_id: string
          p_personal_notes?: string
          p_reminder_at?: string
          p_status: string
        }
        Returns: {
          assignment_id: string
          completed_at: string | null
          created_at: string
          institution_id: string
          personal_notes: string | null
          reminder_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "student_assignment_state"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      upsert_student_exam_state: {
        Args: {
          p_exam_id: string
          p_personal_notes?: string
          p_reminder_at?: string
          p_status: string
        }
        Returns: {
          completed_at: string | null
          created_at: string
          exam_id: string
          institution_id: string
          personal_notes: string | null
          reminder_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "student_exam_state"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      validate_media_asset: {
        Args: {
          p_file_size: number
          p_media_asset_id: string
          p_mime_type: string
          p_purpose: string
        }
        Returns: {
          bucket: string | null
          cloudinary_public_id: string | null
          conversation_id: string | null
          created_at: string
          duration: number | null
          file_size: number | null
          format: string | null
          height: number | null
          id: string
          media_type: string
          metadata: Json
          mime_type: string | null
          moderation_status: string
          original_filename: string | null
          provider: string
          purpose: string
          secure_url: string | null
          status: string
          storage_path: string | null
          thumbnail_url: string | null
          updated_at: string
          user_id: string
          width: number | null
        }
        SetofOptions: {
          from: "*"
          to: "media_assets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      can_deliver_media_asset: { Args: { p_media_asset_id: string }; Returns: boolean }
      submit_content_report: {
        Args: {
          p_reason: string
          p_details?: string
          p_post_id?: string
          p_message_id?: string
          p_comment_id?: string
          p_user_id?: string
          p_discussion_id?: string
          p_media_asset_id?: string
        }
        Returns: string
      }
      review_media_asset: {
        Args: { p_media_asset_id: string; p_action: string; p_reason?: string }
        Returns: {
          bucket: string | null
          cloudinary_public_id: string | null
          conversation_id: string | null
          created_at: string
          duration: number | null
          file_size: number | null
          format: string | null
          height: number | null
          id: string
          media_type: string
          metadata: Json
          mime_type: string | null
          moderation_status: string
          original_filename: string | null
          provider: string
          purpose: string
          secure_url: string | null
          status: string
          storage_path: string | null
          thumbnail_url: string | null
          updated_at: string
          user_id: string
          width: number | null
        }
      }
      weighted_gpa: { Args: { p_items: Json }; Returns: number }
      withdraw_course_enrollment: {
        Args: { p_enrollment_id: string }
        Returns: {
          course_offering_id: string
          created_at: string
          ended_at: string | null
          enrolled_at: string | null
          enrollment_source: string
          id: string
          institution_id: string
          requested_at: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "course_enrollments"
          isOneToOne: true
          isSetofReturn: false
        }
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

/** Convenience aliases used by the app while migrations catch up. */
export type Profile = Tables<'profiles'> & {
  schools?: Tables<'schools'> | null
}
export type ProfileUpdate = TablesUpdate<'profiles'>
export type School = Tables<'schools'>
export type Community = Tables<'communities'> & {
  schools?: Tables<'schools'> | null
}
export type CommunityUpdate = TablesUpdate<'communities'>
