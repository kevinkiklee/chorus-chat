'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Message } from '@/types'
import MessageList from './MessageList'
import MessageInput from './MessageInput'

type Props = {
  initialMessages: Message[]
  channelId: string
  groupId: string
  currentUser: { id: string; display_name: string }
  aiProvider: string
}

export default function ChatView({ initialMessages, channelId, groupId, currentUser, aiProvider }: Props) {
  const [messages, setMessages] = useState<Message[]>(initialMessages)
  const [streamingContent, setStreamingContent] = useState<string | null>(null)
  const [isStreaming, setIsStreaming] = useState(false)
  const seenIds = useState(() => new Set(initialMessages.map(m => m.id)))[0]

  useEffect(() => {
    const supabase = createClient()
    const channel = supabase
      .channel(`messages:${channelId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `channel_id=eq.${channelId}` },
        async (payload) => {
          const newMsg = payload.new as Message
          if (seenIds.has(newMsg.id)) return
          seenIds.add(newMsg.id)

          // Fetch with user_profiles join
          const { data } = await supabase
            .from('messages')
            .select('*, user_profiles(*)')
            .eq('id', newMsg.id)
            .single()

          if (data) {
            setMessages(prev => [...prev, data as Message])
            // If this is the AI message completing a stream, clear the streaming state
            if (data.user_id === null) setStreamingContent(null)
          }
        }
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [channelId, seenIds])

  const handleSend = useCallback(async (content: string) => {
    if (isStreaming) return
    setIsStreaming(true)

    // 1. Save human message
    const msgRes = await fetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channelId, content }),
    })
    const savedMessage = await msgRes.json()
    seenIds.add(savedMessage.id)
    setMessages(prev => [...prev, savedMessage])

    // 2. Stream AI response
    setStreamingContent('')
    try {
      const aiRes = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channelId, groupId, content, senderName: currentUser.display_name }),
      })

      if (!aiRes.ok || !aiRes.body) throw new Error('AI request failed')

      const reader = aiRes.body.getReader()
      const decoder = new TextDecoder()
      let accumulated = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        accumulated += decoder.decode(value, { stream: true })
        setStreamingContent(accumulated)
      }

      // Streaming done. The Realtime subscription will add the completed message.
      // streamingContent will be cleared when we receive the DB insert via Realtime.
    } catch (err) {
      console.error('AI streaming error:', err)
      setStreamingContent(null)
    } finally {
      setIsStreaming(false)
    }
  }, [channelId, groupId, currentUser.display_name, isStreaming, seenIds])

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <MessageList
        messages={messages}
        streamingContent={streamingContent}
        streamingProvider={aiProvider}
      />
      <MessageInput
        onSend={handleSend}
        disabled={isStreaming}
        placeholder={`Message #${channelId}`}
      />
    </div>
  )
}
