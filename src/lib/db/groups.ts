import type { SupabaseClient } from '@supabase/supabase-js'
import type { Group, MemberWithProfile } from '@/types'

export async function getGroups(supabase: SupabaseClient): Promise<Group[]> {
  const { data, error } = await supabase
    .from('groups')
    .select('*, group_memberships!inner(user_id)')
    .order('created_at', { ascending: true })
  if (error) throw error
  return data ?? []
}

export async function getGroupMembers(
  supabase: SupabaseClient,
  groupId: string
): Promise<MemberWithProfile[]> {
  const { data, error } = await supabase
    .from('group_memberships')
    .select('*, user_profiles(*)')
    .eq('group_id', groupId)
  if (error) throw error
  return (data ?? []) as MemberWithProfile[]
}
