import type { MemberWithProfile } from '@/types'

export default function MemberList({ members }: { members: MemberWithProfile[] }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Members</p>
      {members.map(m => (
        <div key={m.user_id} className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center text-white text-sm font-semibold shrink-0">
            {m.user_profiles.display_name[0]?.toUpperCase() ?? '?'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm text-white font-medium truncate">{m.user_profiles.display_name}</p>
            {m.user_profiles.role && (
              <p className="text-xs text-slate-500 truncate">{m.user_profiles.role}</p>
            )}
          </div>
          {m.role === 'owner' && (
            <span className="text-xs text-indigo-400 shrink-0">owner</span>
          )}
        </div>
      ))}
    </div>
  )
}
