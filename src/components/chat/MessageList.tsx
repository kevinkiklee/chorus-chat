'use client'

import { useEffect, useRef } from 'react'
import type { Message } from '@/types'
import MessageComponent from './Message'
import AIStreamingMessage from './AIStreamingMessage'

type Props = {
  messages: Message[]
  streamingContent: string | null
  streamingProvider: string
}

export default function MessageList({ messages, streamingContent, streamingProvider }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, streamingContent])

  return (
    <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-3">
      {messages.map(msg => (
        <MessageComponent key={msg.id} message={msg} />
      ))}
      {streamingContent !== null && (
        <AIStreamingMessage content={streamingContent} provider={streamingProvider} />
      )}
      <div ref={bottomRef} />
    </div>
  )
}
