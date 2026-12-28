
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "league_bonuses": {
                  Row: {
                    "id": string,"league_id": string,"name": string,"points": number,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"league_id": string,"name": string,"points": number,"position": number
                  }
                  Update: {
                    "id"?: string,"league_id"?: string,"name"?: string,"points"?: number,"position"?: number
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
                },"league_rules": {
                  Row: {
                    "author_id": string | null,"captain_doubles": boolean,"created_at": string,"ends_on": string,"fixed_points": number | null,"league_id": string,"names_per_team": number,"reason": string | null,"repeated_names": boolean,"starts_on": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"captain_doubles": boolean,"created_at"?: string,"ends_on": string,"fixed_points"?: number | null,"league_id": string,"names_per_team": number,"reason"?: string | null,"repeated_names": boolean,"starts_on": string,"version": number
                  }
                  Update: {
                    "author_id"?: string | null,"captain_doubles"?: boolean,"created_at"?: string,"ends_on"?: string,"fixed_points"?: number | null,"league_id"?: string,"names_per_team"?: number,"reason"?: string | null,"repeated_names"?: boolean,"starts_on"?: string,"version"?: number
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
                    "admin_id": string,"created_at": string,"id": string,"name": string,"phase": Database["public"]['Enums']["league_phase"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "admin_id": string,"created_at"?: string,"id"?: string,"name": string,"phase"?: Database["public"]['Enums']["league_phase"],"updated_at"?: string
                  }
                  Update: {
                    "admin_id"?: string,"created_at"?: string,"id"?: string,"name"?: string,"phase"?: Database["public"]['Enums']["league_phase"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "admin_is_member"
      columns: ["id","admin_id"]
isOneToOne: false
      referencedRelation: "memberships"
      referencedColumns: ["league_id","player_id"]
    }
                  ]
                },"memberships": {
                  Row: {
                    "joined_at": string,"league_id": string,"player_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "joined_at"?: string,"league_id": string,"player_id": string
                  }
                  Update: {
                    "joined_at"?: string,"league_id"?: string,"player_id"?: string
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
                },"people": {
                  Row: {
                    "born_on": string,"checked_at": string,"dead": boolean,"died_on": string | null,"id": string,"name": string,"occupation": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "born_on": string,"checked_at"?: string,"dead"?: boolean,"died_on"?: string | null,"id": string,"name": string,"occupation"?: string | null
                  }
                  Update: {
                    "born_on"?: string,"checked_at"?: string,"dead"?: boolean,"died_on"?: string | null,"id"?: string,"name"?: string,"occupation"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"picks": {
                  Row: {
                    "is_captain": boolean,"league_id": string,"person_id": string,"picked_at": string,"player_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "is_captain"?: boolean,"league_id": string,"person_id": string,"picked_at"?: string,"player_id": string
                  }
                  Update: {
                    "is_captain"?: boolean,"league_id"?: string,"person_id"?: string,"picked_at"?: string,"player_id"?: string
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
                    "created_at": string,"display_name": string,"email_notifications": boolean,"id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name": string,"email_notifications"?: boolean,"id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string,"email_notifications"?: boolean,"id"?: string,"updated_at"?: string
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
"choose_captain":
{ Args: { "p_league": string,"p_person": string }; Returns: undefined
                           },
"create_league":
{ Args: { "p_bonuses": Json,"p_captain_doubles": boolean,"p_ends_on": string,"p_fixed_points": number,"p_name": string,"p_names_per_team": number,"p_repeated_names": boolean,"p_starts_on": string }; Returns: string
                           },
"disable_invite":
{ Args: { "p_league": string }; Returns: undefined
                           },
"invite_preview":
{ Args: { "p_code": string }; Returns: {
              "admin_name": string,"bonuses": Json,"captain_doubles": boolean,"ends_on": string,"fixed_points": number,"league_name": string,"names_per_team": number,"repeated_names": boolean,"starts_on": string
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
"open_enrollment":
{ Args: { "p_league": string }; Returns: undefined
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
"save_person":
{ Args: { "p_person": Json,"p_secret": string }; Returns: undefined
                           },
"taken_people":
{ Args: { "p_league": string,"p_people": (string)[] }; Returns: string[]
                           },
"transfer_admin":
{ Args: { "p_league": string,"p_player": string }; Returns: undefined
                           },
"update_league":
{ Args: { "p_bonuses": Json,"p_captain_doubles": boolean,"p_ends_on": string,"p_fixed_points": number,"p_league": string,"p_name": string,"p_names_per_team": number,"p_repeated_names": boolean,"p_starts_on": string }; Returns: undefined
                           }
          }
          Enums: {
            "league_phase": "preparation"|"enrollment"|"running"|"finished"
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
            "league_phase": ["preparation", "enrollment", "running", "finished"]
          }
        }
} as const
