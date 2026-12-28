
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "death_events": {
                  Row: {
                    "decided_at": string | null,"decided_by": string | null,"died_on": string | null,"id": string,"league_id": string,"person_id": string,"proposed_at": string,"source_url": string | null,"status": Database["public"]['Enums']["death_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "decided_at"?: string | null,"decided_by"?: string | null,"died_on"?: string | null,"id"?: string,"league_id": string,"person_id": string,"proposed_at"?: string,"source_url"?: string | null,"status"?: Database["public"]['Enums']["death_status"]
                  }
                  Update: {
                    "decided_at"?: string | null,"decided_by"?: string | null,"died_on"?: string | null,"id"?: string,"league_id"?: string,"person_id"?: string,"proposed_at"?: string,"source_url"?: string | null,"status"?: Database["public"]['Enums']["death_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "death_events_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "death_events_league_id_fkey"
      columns: ["league_id"]
isOneToOne: false
      referencedRelation: "leagues"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "death_events_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    }
                  ]
                },"event_bonuses": {
                  Row: {
                    "bonus_id": string,"event_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bonus_id": string,"event_id": string
                  }
                  Update: {
                    "bonus_id"?: string,"event_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_bonuses_bonus_id_fkey"
      columns: ["bonus_id"]
isOneToOne: false
      referencedRelation: "league_bonuses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_bonuses_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "death_events"
      referencedColumns: ["id"]
    }
                  ]
                },"league_bonuses": {
                  Row: {
                    "description": string | null,"id": string,"league_id": string,"name": string,"points": number,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "description"?: string | null,"id"?: string,"league_id": string,"name": string,"points": number,"position": number
                  }
                  Update: {
                    "description"?: string | null,"id"?: string,"league_id"?: string,"name"?: string,"points"?: number,"position"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "league_bonuses_league_id_fkey"
      columns: ["league_id"]
isOneToOne: false
      referencedRelation: "leagues"
      referencedColumns: ["id"]
    }
                  ]
                },"league_invites": {
                  Row: {
                    "code": string,"created_at": string,"league_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"league_id": string
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"league_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "league_invites_league_id_fkey"
      columns: ["league_id"]
isOneToOne: true
      referencedRelation: "leagues"
      referencedColumns: ["id"]
    }
                  ]
                },"league_log": {
                  Row: {
                    "author_id": string | null,"automatic": boolean,"details": NonNullable<Json>,"happened_at": string,"id": number,"kind": string,"league_id": string,"person_id": string | null,"reason": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"automatic": boolean,"details"?: NonNullable<Json>,"happened_at"?: string,"id"?: never,"kind": string,"league_id": string,"person_id"?: string | null,"reason"?: string | null
                  }
                  Update: {
                    "author_id"?: string | null,"automatic"?: boolean,"details"?: NonNullable<Json>,"happened_at"?: string,"id"?: never,"kind"?: string,"league_id"?: string,"person_id"?: string | null,"reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "league_log_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "league_log_league_id_fkey"
      columns: ["league_id"]
isOneToOne: false
      referencedRelation: "leagues"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "league_log_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    }
                  ]
                },"league_rules": {
                  Row: {
                    "author_id": string | null,"captain_doubles": boolean,"created_at": string,"cursed_under_40": boolean,"ends_on": string,"fixed_points": number | null,"league_id": string,"local_person": boolean,"names_per_team": number,"notes": string | null,"reason": string | null,"repeated_names": boolean,"starts_on": string,"teams_voted": boolean,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"captain_doubles": boolean,"created_at"?: string,"cursed_under_40"?: boolean,"ends_on": string,"fixed_points"?: number | null,"league_id": string,"local_person"?: boolean,"names_per_team": number,"notes"?: string | null,"reason"?: string | null,"repeated_names": boolean,"starts_on": string,"teams_voted"?: boolean,"version": number
                  }
                  Update: {
                    "author_id"?: string | null,"captain_doubles"?: boolean,"created_at"?: string,"cursed_under_40"?: boolean,"ends_on"?: string,"fixed_points"?: number | null,"league_id"?: string,"local_person"?: boolean,"names_per_team"?: number,"notes"?: string | null,"reason"?: string | null,"repeated_names"?: boolean,"starts_on"?: string,"teams_voted"?: boolean,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "league_rules_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "league_rules_league_id_fkey"
      columns: ["league_id"]
isOneToOne: false
      referencedRelation: "leagues"
      referencedColumns: ["id"]
    }
                  ]
                },"leagues": {
                  Row: {
                    "admin_id": string,"created_at": string,"id": string,"name": string,"phase": Database["public"]['Enums']["league_phase"],"previous_id": string | null,"started_on": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "admin_id": string,"created_at"?: string,"id"?: string,"name": string,"phase"?: Database["public"]['Enums']["league_phase"],"previous_id"?: string | null,"started_on"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "admin_id"?: string,"created_at"?: string,"id"?: string,"name"?: string,"phase"?: Database["public"]['Enums']["league_phase"],"previous_id"?: string | null,"started_on"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "admin_is_member"
      columns: ["id","admin_id"]
isOneToOne: false
      referencedRelation: "memberships"
      referencedColumns: ["league_id","player_id"]
    },{
      foreignKeyName: "leagues_previous_id_fkey"
      columns: ["previous_id"]
isOneToOne: true
      referencedRelation: "leagues"
      referencedColumns: ["id"]
    }
                  ]
                },"memberships": {
                  Row: {
                    "joined_at": string,"league_id": string,"left_at": string | null,"player_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "joined_at"?: string,"league_id": string,"left_at"?: string | null,"player_id": string
                  }
                  Update: {
                    "joined_at"?: string,"league_id"?: string,"left_at"?: string | null,"player_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "memberships_league_id_fkey"
      columns: ["league_id"]
isOneToOne: false
      referencedRelation: "leagues"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "memberships_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "attempts": number,"claimed_at": string | null,"created_at": string,"event_id": string | null,"id": string,"league_id": string,"log_id": number | null,"next_try_at": string,"player_id": string,"sent_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"claimed_at"?: string | null,"created_at"?: string,"event_id"?: string | null,"id"?: string,"league_id": string,"log_id"?: number | null,"next_try_at"?: string,"player_id": string,"sent_at"?: string | null
                  }
                  Update: {
                    "attempts"?: number,"claimed_at"?: string | null,"created_at"?: string,"event_id"?: string | null,"id"?: string,"league_id"?: string,"log_id"?: number | null,"next_try_at"?: string,"player_id"?: string,"sent_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "death_events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_league_id_fkey"
      columns: ["league_id"]
isOneToOne: false
      referencedRelation: "leagues"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_log_id_fkey"
      columns: ["log_id"]
isOneToOne: false
      referencedRelation: "league_log"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"people": {
                  Row: {
                    "born_on": string,"checked_at": string,"dead": boolean,"died_on": string | null,"id": string,"league_id": string | null,"name": string,"occupation": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "born_on": string,"checked_at"?: string,"dead"?: boolean,"died_on"?: string | null,"id": string,"league_id"?: string | null,"name": string,"occupation"?: string | null
                  }
                  Update: {
                    "born_on"?: string,"checked_at"?: string,"dead"?: boolean,"died_on"?: string | null,"id"?: string,"league_id"?: string | null,"name"?: string,"occupation"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "people_league_id_fkey"
      columns: ["league_id"]
isOneToOne: false
      referencedRelation: "leagues"
      referencedColumns: ["id"]
    }
                  ]
                },"pick_votes": {
                  Row: {
                    "approves": boolean,"league_id": string,"person_id": string,"player_id": string,"voter_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "approves": boolean,"league_id": string,"person_id": string,"player_id": string,"voter_id": string
                  }
                  Update: {
                    "approves"?: boolean,"league_id"?: string,"person_id"?: string,"player_id"?: string,"voter_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "pick_votes_league_id_player_id_person_id_fkey"
      columns: ["league_id","player_id","person_id"]
isOneToOne: false
      referencedRelation: "picks"
      referencedColumns: ["league_id","player_id","person_id"]
    },{
      foreignKeyName: "pick_votes_league_id_voter_id_fkey"
      columns: ["league_id","voter_id"]
isOneToOne: false
      referencedRelation: "memberships"
      referencedColumns: ["league_id","player_id"]
    }
                  ]
                },"picks": {
                  Row: {
                    "is_captain": boolean,"is_cursed": boolean,"league_id": string,"person_id": string,"picked_at": string,"player_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "is_captain"?: boolean,"is_cursed"?: boolean,"league_id": string,"person_id": string,"picked_at"?: string,"player_id": string
                  }
                  Update: {
                    "is_captain"?: boolean,"is_cursed"?: boolean,"league_id"?: string,"person_id"?: string,"picked_at"?: string,"player_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "picks_league_id_player_id_fkey"
      columns: ["league_id","player_id"]
isOneToOne: false
      referencedRelation: "memberships"
      referencedColumns: ["league_id","player_id"]
    },{
      foreignKeyName: "picks_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"display_name": string,"email_notifications": boolean,"id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"display_name": string,"email_notifications"?: boolean,"id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"display_name"?: string,"email_notifications"?: boolean,"id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "add_pick":
{ Args: { "p_league": string,"p_person": string }; Returns: undefined
                           },
"cancel_death":
{ Args: { "p_event": string,"p_reason": string }; Returns: undefined
                           },
"change_bonuses":
{ Args: { "p_bonuses": (string)[],"p_event": string }; Returns: undefined
                           },
"change_rules":
{ Args: { "p_bonuses": Json,"p_captain_doubles": boolean,"p_cursed_under_40"?: boolean,"p_ends_on": string,"p_fixed_points": number,"p_league": string,"p_notes"?: string,"p_reason": string }; Returns: undefined
                           },
"choose_captain":
{ Args: { "p_league": string,"p_person": string }; Returns: undefined
                           },
"choose_cursed":
{ Args: { "p_league": string,"p_person": string }; Returns: undefined
                           },
"claim_notifications":
{ Args: { "p_secret": string }; Returns: {
              "author_name": string,"automatic": boolean,"details": Json,"died_on": string,"email": string,"id": string,"kind": string,"league_id": string,"league_name": string,"person_name": string,"reason": string
            }[]
                           },
"confirm_death":
{ Args: { "p_bonuses": (string)[],"p_died_on": string,"p_event": string }; Returns: undefined
                           },
"create_league":
{ Args: { "p_bonuses": Json,"p_captain_doubles": boolean,"p_cursed_under_40"?: boolean,"p_ends_on": string,"p_fixed_points": number,"p_local_person"?: boolean,"p_name": string,"p_names_per_team": number,"p_notes"?: string,"p_repeated_names": boolean,"p_starts_on": string,"p_teams_voted"?: boolean }; Returns: string
                           },
"delete_account":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"disable_invite":
{ Args: { "p_league": string }; Returns: undefined
                           },
"invite_preview":
{ Args: { "p_code": string }; Returns: {
              "admin_name": string,"bonuses": Json,"captain_doubles": boolean,"cursed_under_40": boolean,"ends_on": string,"fixed_points": number,"league_name": string,"local_person": boolean,"names_per_team": number,"repeated_names": boolean,"starts_on": string,"teams_voted": boolean
            }[]
                           },
"join_league":
{ Args: { "p_code": string }; Returns: string
                           },
"league_players":
{ Args: { "p_league": string }; Returns: {
              "display_name": string,"is_admin": boolean,"names_chosen": number,"player_id": string,"ready": boolean
            }[]
                           },
"league_points":
{ Args: { "p_league": string }; Returns: {
              "age": number,"base": number,"bonus": number,"captain": boolean,"cursed": boolean,"died_on": string,"event_id": string,"person_id": string,"player_id": string,"points": number
            }[]
                           },
"league_review":
{ Args: { "p_league": string }; Returns: {
              "my_vote": boolean,"person_id": string,"player_id": string,"status": string
            }[]
                           },
"league_standings":
{ Args: { "p_league": string }; Returns: {
              "deaths": number,"display_name": string,"place": number,"player_id": string,"points": number
            }[]
                           },
"leave_league":
{ Args: { "p_league": string }; Returns: undefined
                           },
"open_enrollment":
{ Args: { "p_league": string }; Returns: undefined
                           },
"people_to_check":
{ Args: { "p_secret": string }; Returns: string[]
                           },
"preview_rules":
{ Args: { "p_bonuses": Json,"p_captain_doubles": boolean,"p_cursed_under_40"?: boolean,"p_ends_on": string,"p_fixed_points": number,"p_league": string }; Returns: {
              "deaths": number,"display_name": string,"place": number,"player_id": string,"points": number
            }[]
                           },
"propose_local":
{ Args: { "p_born_on": string,"p_league": string,"p_name": string }; Returns: undefined
                           },
"record_checks":
{ Args: { "p_people": Json,"p_secret": string }; Returns: undefined
                           },
"reject_death":
{ Args: { "p_event": string }; Returns: undefined
                           },
"remove_pick":
{ Args: { "p_league": string,"p_person": string }; Returns: undefined
                           },
"remove_player":
{ Args: { "p_league": string,"p_player": string }; Returns: undefined
                           },
"renew_invite":
{ Args: { "p_league": string }; Returns: undefined
                           },
"repeat_league":
{ Args: { "p_ends_on": string,"p_league": string,"p_starts_on": string }; Returns: string
                           },
"repeated_leagues":
{ Args: Record<PropertyKey, never>; Returns: {
              "admin_name": string,"code": string,"league_name": string
            }[]
                           },
"report_death":
{ Args: { "p_bonuses": (string)[],"p_died_on": string,"p_league": string,"p_person": string,"p_source": string }; Returns: string
                           },
"reveal_teams":
{ Args: { "p_league": string }; Returns: undefined
                           },
"review_voters":
{ Args: { "p_league": string }; Returns: {
              "done": boolean,"player_id": string
            }[]
                           },
"save_person":
{ Args: { "p_person": Json,"p_secret": string }; Returns: undefined
                           },
"settle_notifications":
{ Args: { "p_refused": (string)[],"p_secret": string,"p_sent": (string)[] }; Returns: undefined
                           },
"start_league":
{ Args: { "p_league": string }; Returns: undefined
                           },
"taken_people":
{ Args: { "p_league": string,"p_people": (string)[] }; Returns: string[]
                           },
"transfer_admin":
{ Args: { "p_league": string,"p_player": string }; Returns: undefined
                           },
"update_league":
{ Args: { "p_bonuses": Json,"p_captain_doubles": boolean,"p_cursed_under_40"?: boolean,"p_ends_on": string,"p_fixed_points": number,"p_league": string,"p_local_person"?: boolean,"p_name": string,"p_names_per_team": number,"p_notes"?: string,"p_repeated_names": boolean,"p_starts_on": string,"p_teams_voted"?: boolean }; Returns: undefined
                           },
"vote_team":
{ Args: { "p_league": string,"p_people": (string)[],"p_player": string,"p_rejected": (string)[] }; Returns: undefined
                           }
          }
          Enums: {
            "death_status": "proposed"|"confirmed"|"rejected"|"cancelled"|"withdrawn","league_phase": "preparation"|"enrollment"|"review"|"running"|"finished"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "death_status": ["proposed", "confirmed", "rejected", "cancelled", "withdrawn"],"league_phase": ["preparation", "enrollment", "review", "running", "finished"]
          }
        }
} as const
