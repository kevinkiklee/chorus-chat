'use client'

import { useState } from 'react'

const MODELS = {
  google: [
    { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
    { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
  ],
  anthropic: [
    { id: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6' },
    { id: 'claude-haiku-4-5-20251001', label: 'Claude Haiku 4.5' },
  ],
  openai: [
    { id: 'gpt-4o', label: 'GPT-4o' },
    { id: 'gpt-4o-mini', label: 'GPT-4o mini' },
  ],
} as const

type AIProvider = keyof typeof MODELS

type Props = {
  groupId: string
  currentProvider: AIProvider
  currentModel: string
}

export default function AIProviderSelector({ groupId, currentProvider, currentModel }: Props) {
  const [provider, setProvider] = useState<AIProvider>(currentProvider)
  const [model, setModel] = useState(currentModel)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  async function save() {
    setSaving(true)
    await fetch(`/api/groups/${groupId}/settings`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider, model }),
    })
    setSaving(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">AI Model</p>
      <select
        className="bg-slate-800 text-white text-sm rounded-lg px-2 py-1.5 outline-none"
        value={provider}
        onChange={e => {
          const p = e.target.value as AIProvider
          setProvider(p)
          setModel(MODELS[p][0].id)
        }}
      >
        <option value="google">Google</option>
        <option value="anthropic">Anthropic</option>
        <option value="openai">OpenAI</option>
      </select>
      <select
        className="bg-slate-800 text-white text-sm rounded-lg px-2 py-1.5 outline-none"
        value={model}
        onChange={e => setModel(e.target.value)}
      >
        {MODELS[provider].map(m => (
          <option key={m.id} value={m.id}>{m.label}</option>
        ))}
      </select>
      <button
        onClick={save}
        disabled={saving}
        className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium py-1.5 rounded-lg transition"
      >
        {saved ? 'Saved!' : saving ? 'Saving...' : 'Apply'}
      </button>
    </div>
  )
}
