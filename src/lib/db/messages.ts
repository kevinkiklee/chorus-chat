import type { SupabaseClient } from '@supabase/supabase-js'
import type { Message } from '@/types'

export async function getRecentMessages(
  supabase: SupabaseClient,
  channelId: string,
  limit = 20
): Promise<Message[]> {
  const { data, error } = await supabase
    .from('messages')
    .select('*, user_profiles(*)')
    .eq('channel_id', channelId)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return (data ?? []).reverse() as Message[]
}

export async function insertMessage(
  supabase: SupabaseClient,
  message: { channel_id: string; user_id: string | null; content: string; role: 'human' | 'assistant'; ai_provider?: string | null }
): Promise<Message> {
  const { data, error } = await supabase
    .from('messages')
    .insert(message)
    .select('*, user_profiles(*)')
    .single()
  if (error) throw error
  return data as Message
}
