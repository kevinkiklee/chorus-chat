'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Channel } from '@/types'

type Props = {
  groupId: string
  channels: Channel[]
  activeChannelId: string
}

export default function ChannelList({ groupId, channels, activeChannelId }: Props) {
  const router = useRouter()
  const [showForm, setShowForm] = useState(false)
  const [newName, setNewName] = useState('')

  async function createChannel() {
    if (!newName.trim()) return
    const res = await fetch(`/api/groups/${groupId}/channels`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName.trim() }),
    })
    if (!res.ok) {
      setShowForm(false)
      setNewName('')
      return
    }
    const channel = await res.json()
    setNewName('')
    setShowForm(false)
    router.push(`/groups/${groupId}/${channel.id}`)
  }

  return (
    <nav className="flex-1 overflow-y-auto px-2 py-2">
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider px-2 mb-1">Channels</p>
      {channels.map(ch => (
        <Link
          key={ch.id}
          href={`/groups/${groupId}/${ch.id}`}
          className={`flex items-center gap-1.5 px-2 py-1 rounded text-sm transition ${
            ch.id === activeChannelId
              ? 'bg-indigo-600 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <span className={ch.id === activeChannelId ? 'text-white/60' : 'text-slate-500'}>#</span>
          {ch.name}
        </Link>
      ))}
      {showForm ? (
        <div className="px-2 mt-2 flex flex-col gap-1">
          <input
            autoFocus
            className="bg-slate-800 text-white text-sm rounded px-2 py-1 outline-none w-full"
            placeholder="channel-name"
            value={newName}
            onChange={e => setNewName(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') createChannel(); if (e.key === 'Escape') setShowForm(false) }}
          />
          <div className="flex gap-1 text-xs">
            <button onClick={createChannel} className="text-indigo-400 hover:text-indigo-300">Add</button>
            <button onClick={() => setShowForm(false)} className="text-slate-500 hover:text-slate-400">Cancel</button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-1.5 px-2 py-1 rounded text-sm text-slate-500 hover:text-slate-300 transition w-full mt-1"
        >
          + add channel
        </button>
      )}
    </nav>
  )
}
