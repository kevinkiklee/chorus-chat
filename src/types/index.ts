export type UserProfile = {
  user_id: string
  display_name: string
  role: string | null
  background: string | null
  goals: string | null
  updated_at: string
}

export type Group = {
  id: string
  name: string
  description: string | null
  created_by: string
  created_at: string
}

export type GroupMembership = {
  group_id: string
  user_id: string
  role: 'owner' | 'member'
  joined_at: string
}

export type Channel = {
  id: string
  group_id: string
  name: string
  description: string | null
  created_at: string
}

export type Message = {
  id: string
  channel_id: string
  user_id: string | null
  content: string
  role: 'human' | 'assistant'
  ai_provider: string | null
  created_at: string
  user_profiles?: UserProfile | null
}

export type AIProviderSettings = {
  group_id: string
  provider: 'google' | 'anthropic' | 'openai'
  model: string
  updated_at: string
}

export type MemberWithProfile = GroupMembership & {
  user_profiles: UserProfile
}
