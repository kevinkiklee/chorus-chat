import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { streamText } from 'ai'
import { getModel } from '@/lib/ai/providers'
import { buildSystemPrompt } from '@/lib/ai/context'
import { retrieveRelevantMemories } from '@/lib/ai/memory'
import { getRecentMessages } from '@/lib/db/messages'
import { getGroupMembers } from '@/lib/db/groups'
import { embedText } from '@/lib/ai/embed'
import { insertMemory } from '@/lib/db/memories'
import { serviceClient } from '@/lib/supabase/service'

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { channelId, groupId, content, senderName } = await request.json()

  // Fetch group AI settings
  const { data: aiSettings } = await supabase
    .from('ai_provider_settings')
    .select('*')
    .eq('group_id', groupId)
    .single()

  const provider = aiSettings?.provider ?? 'google'
  const model = aiSettings?.model ?? 'gemini-2.5-flash'

  // Fetch group info
  const { data: group } = await supabase.from('groups').select('name').eq('id', groupId).single()
  const { data: channel } = await supabase.from('channels').select('name, description').eq('id', channelId).single()

  // Assemble context
  const [members, recentMessages, memories] = await Promise.all([
    getGroupMembers(supabase, groupId),
    getRecentMessages(supabase, channelId, 20),
    retrieveRelevantMemories(channelId, content),
  ])

  const systemPrompt = buildSystemPrompt({
    groupName: group?.name ?? '',
    channelName: channel?.name ?? '',
    channelDescription: channel?.description ?? null,
    memberProfiles: members.map(m => m.user_profiles),
    memories,
    recentMessages: recentMessages.map(m => ({ ...m, user_profiles: m.user_profiles ?? null })),
    newMessageSenderName: senderName,
    newMessageContent: content,
  })

  const aiModel = getModel(provider as 'google' | 'anthropic' | 'openai', model)

  const result = streamText({
    model: aiModel,
    system: systemPrompt,
    messages: [{ role: 'user', content: `[${senderName}]: ${content}` }],
    onFinish: async ({ text }) => {
      // Save completed AI response to DB
      const { data: aiMessage } = await serviceClient
        .from('messages')
        .insert({ channel_id: channelId, user_id: null, content: text, ai_provider: provider, role: 'assistant' })
        .select()
        .single()

      // Embed AI response into memory
      if (aiMessage) {
        embedText(text)
          .then(embedding => insertMemory({ channelId, userId: null, content: text, embedding }))
          .catch(err => console.error('AI memory insert failed:', err))
      }
    },
  })

  return result.toTextStreamResponse()
}
