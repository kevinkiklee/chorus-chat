import type { SupabaseClient } from '@supabase/supabase-js'
import type { Channel } from '@/types'

export async function getChannels(
  supabase: SupabaseClient,
  groupId: string
): Promise<Channel[]> {
  const { data, error } = await supabase
    .from('channels')
    .select('*')
    .eq('group_id', groupId)
    .order('created_at', { ascending: true })
  if (error) throw error
  return data ?? []
}
