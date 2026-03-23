import { embedText } from './embed'
import { searchMemories } from '@/lib/db/memories'
import type { MemoryChunk } from './context'

export async function retrieveRelevantMemories(
  channelId: string,
  query: string
): Promise<MemoryChunk[]> {
  const embedding = await embedText(query)
  return searchMemories(channelId, embedding)
}
