import { createClient } from '@/lib/supabase/server'
import { getProfile } from '@/lib/db/profiles'

export default async function UserInfo({ userId }: { userId: string }) {
  const supabase = await createClient()
  const profile = await getProfile(supabase, userId)

  return (
    <div className="border-t border-slate-800 px-4 py-3 flex items-center gap-2">
      <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-white text-sm font-semibold shrink-0">
        {profile?.display_name?.[0]?.toUpperCase() ?? '?'}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-white font-medium truncate">{profile?.display_name ?? 'You'}</p>
        <p className="text-xs text-slate-500 truncate">{profile?.role ?? ''}</p>
      </div>
    </div>
  )
}
