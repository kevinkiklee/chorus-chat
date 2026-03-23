import type { UserProfile, Message } from '@/types'

export type MemoryChunk = {
  content: string
  user_display_name: string | null
  created_at: string
}

export type ContextInput = {
  groupName: string
  channelName: string
  channelDescription: string | null
  memberProfiles: UserProfile[]
  memories: MemoryChunk[]
  recentMessages: (Message & { user_profiles: UserProfile | null })[]
  newMessageSenderName: string
  newMessageContent: string
}

export function buildSystemPrompt(input: ContextInput): string {
  const { groupName, channelName, channelDescription, memberProfiles, memories, recentMessages } = input

  const parts: string[] = []

  parts.push(
    `## Who you are\nYou are a collaborative AI assistant for the group "${groupName}", ` +
    `in the "${channelName}" channel${channelDescription ? ` (${channelDescription})` : ''}. ` +
    `Help the group work through their ideas. Address people by name when relevant.`
  )

  if (memberProfiles.length > 0) {
    const profileLines = memberProfiles.map(p => {
      const details = [p.role, p.background, p.goals ? `Goals: ${p.goals}` : null]
        .filter(Boolean)
        .join('. ')
      return `- **${p.display_name}**: ${details || 'No profile details'}`
    })
    parts.push(`## People in this group\n${profileLines.join('\n')}`)
  }

  if (memories.length > 0) {
    const memLines = memories.map(m => {
      const date = new Date(m.created_at).toLocaleDateString()
      return `[${m.user_display_name ?? 'AI'}, ${date}]: ${m.content}`
    })
    parts.push(`## Relevant past context\n${memLines.join('\n')}`)
  }

  if (recentMessages.length > 0) {
    const msgLines = recentMessages.map(m => {
      const sender = m.user_id === null
        ? `AI (${m.ai_provider})`
        : (m.user_profiles?.display_name ?? 'Unknown')
      return `[${sender}]: ${m.content}`
    })
    parts.push(`## Recent conversation\n${msgLines.join('\n')}`)
  }

  return parts.join('\n\n')
}
