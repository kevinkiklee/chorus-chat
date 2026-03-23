'use client'

import { useState } from 'react'

type Props = {
  onSend: (content: string) => Promise<void>
  disabled?: boolean
  placeholder?: string
}

export default function MessageInput({ onSend, disabled, placeholder }: Props) {
  const [content, setContent] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = content.trim()
    if (!trimmed || disabled) return
    setContent('')
    await onSend(trimmed)
  }

  return (
    <form onSubmit={handleSubmit} className="px-4 py-3 border-t border-slate-800 flex gap-2">
      <input
        className="flex-1 bg-slate-800 text-white rounded-lg px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500 placeholder-slate-500"
        placeholder={placeholder ?? 'Send a message...'}
        value={content}
        onChange={e => setContent(e.target.value)}
        disabled={disabled}
      />
      <button
        type="submit"
        disabled={disabled || !content.trim()}
        className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-medium px-4 py-2.5 rounded-lg text-sm transition"
      >
        Send
      </button>
    </form>
  )
}
