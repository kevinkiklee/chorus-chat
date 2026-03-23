import type { SupabaseClient } from '@supabase/supabase-js'
import type { UserProfile } from '@/types'

export async function getProfile(
  supabase: SupabaseClient,
  userId: string
): Promise<UserProfile | null> {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('user_id', userId)
    .single()
  // PGRST116 = "no rows returned" — not an error, just means no profile yet
  if (error && error.code !== 'PGRST116') throw error
  return data
}

export async function upsertProfile(
  supabase: SupabaseClient,
  profile: Omit<UserProfile, 'updated_at'>
): Promise<void> {
  const { error } = await supabase
    .from('user_profiles')
    .upsert({ ...profile, updated_at: new Date().toISOString() })
  if (error) throw error
}
