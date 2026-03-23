'use client'

import { createClient } from '@/lib/supabase/client'

export default function LoginPage() {
  const supabase = createClient()

  async function signInWithGoogle() {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    })
  }

  async function signInWithGitHub() {
    await supabase.auth.signInWithOAuth({
      provider: 'github',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    })
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950">
      <div className="bg-slate-900 rounded-xl p-8 w-full max-w-sm flex flex-col gap-4">
        <h1 className="text-2xl font-bold text-white text-center">Chorus Chat</h1>
        <p className="text-slate-400 text-sm text-center">
          Collaborate with your team and AI together
        </p>
        <button
          onClick={signInWithGoogle}
          className="w-full bg-white text-slate-900 font-medium py-2.5 px-4 rounded-lg hover:bg-slate-100 transition"
        >
          Continue with Google
        </button>
        <button
          onClick={signInWithGitHub}
          className="w-full bg-slate-700 text-white font-medium py-2.5 px-4 rounded-lg hover:bg-slate-600 transition"
        >
          Continue with GitHub
        </button>
      </div>
    </div>
  )
}
