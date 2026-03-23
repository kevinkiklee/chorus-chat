'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function OnboardingPage() {
  const router = useRouter()
  const [form, setForm] = useState({ display_name: '', role: '', background: '', goals: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) router.push('/login')
    })
  }, [router])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.display_name.trim()) {
      setError('Display name is required')
      return
    }
    setLoading(true)
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }

    const { error: err } = await supabase.from('user_profiles').upsert({
      user_id: user.id,
      display_name: form.display_name.trim(),
      role: form.role.trim() || null,
      background: form.background.trim() || null,
      goals: form.goals.trim() || null,
      updated_at: new Date().toISOString(),
    })

    if (err) { setError(err.message); setLoading(false); return }
    router.push('/groups')
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950">
      <form onSubmit={handleSubmit} className="bg-slate-900 rounded-xl p-8 w-full max-w-md flex flex-col gap-4">
        <h1 className="text-xl font-bold text-white">Tell us about yourself</h1>
        <p className="text-slate-400 text-sm">This helps the AI understand who you are.</p>

        {error && <p className="text-red-400 text-sm">{error}</p>}

        <label className="flex flex-col gap-1">
          <span className="text-sm text-slate-300">Display name *</span>
          <input
            className="bg-slate-800 text-white rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            value={form.display_name}
            onChange={e => setForm(f => ({ ...f, display_name: e.target.value }))}
            placeholder="Sarah"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-sm text-slate-300">Role</span>
          <input
            className="bg-slate-800 text-white rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            value={form.role}
            onChange={e => setForm(f => ({ ...f, role: e.target.value }))}
            placeholder="Co-founder, marketing background"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-sm text-slate-300">Background</span>
          <textarea
            className="bg-slate-800 text-white rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
            rows={3}
            value={form.background}
            onChange={e => setForm(f => ({ ...f, background: e.target.value }))}
            placeholder="10 years in B2B SaaS, previously at..."
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-sm text-slate-300">Goals</span>
          <textarea
            className="bg-slate-800 text-white rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
            rows={2}
            value={form.goals}
            onChange={e => setForm(f => ({ ...f, goals: e.target.value }))}
            placeholder="Build a profitable B2B product within 12 months"
          />
        </label>

        <button
          type="submit"
          disabled={loading}
          className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-medium py-2.5 rounded-lg transition"
        >
          {loading ? 'Saving...' : 'Continue'}
        </button>
      </form>
    </div>
  )
}
