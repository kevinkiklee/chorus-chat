import { serviceClient } from '@/lib/supabase/service'
import type { MemoryChunk } from '@/lib/ai/context'

export async function insertMemory(params: {
  channelId: string
  userId: string | null
  content: string
  embedding: number[]
}): Promise<void> {
  const { error } = await serviceClient.from('memories').insert({
    channel_id: params.channelId,
    user_id: params.userId,
    content: params.content,
    embedding: params.embedding,
  })
  if (error) throw error
}

export async function searchMemories(
  channelId: string,
  queryEmbedding: number[],
  k = 10
): Promise<MemoryChunk[]> {
  const { data, error } = await serviceClient.rpc('match_memories', {
    query_embedding: queryEmbedding,
    match_channel_id: channelId,
    match_count: k,
  })
  if (error) throw error
  return (data ?? []).map((row: { content: string; display_name: string; created_at: string }) => ({
    content: row.content,
    user_display_name: row.display_name,
    created_at: row.created_at,
  }))
}
