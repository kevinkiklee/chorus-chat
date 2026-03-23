import { createClient } from '@/lib/supabase/server'
import { getGroupMembers } from '@/lib/db/groups'
import MemberList from './MemberList'
import AIProviderSelector from './AIProviderSelector'

type Props = {
  groupId: string
  currentUserId: string
}

export default async function RightPanel({ groupId, currentUserId }: Props) {
  const supabase = await createClient()

  const [members, aiSettings, membership] = await Promise.all([
    getGroupMembers(supabase, groupId),
    supabase.from('ai_provider_settings').select('*').eq('group_id', groupId).single(),
    supabase.from('group_memberships').select('role').eq('group_id', groupId).eq('user_id', currentUserId).single(),
  ])

  const isOwner = membership.data?.role === 'owner'
  const provider = (aiSettings.data?.provider ?? 'google') as 'google' | 'anthropic' | 'openai'
  const model = aiSettings.data?.model ?? 'gemini-2.5-flash'

  return (
    <aside className="w-56 bg-slate-900 border-l border-slate-800 flex flex-col gap-6 p-4 shrink-0 overflow-y-auto">
      <MemberList members={members} />
      {isOwner && (
        <AIProviderSelector groupId={groupId} currentProvider={provider} currentModel={model} />
      )}
      {!isOwner && (
        <div>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">AI Model</p>
          <p className="text-sm text-slate-400">{provider} / {model}</p>
        </div>
      )}
      <div>
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Invite</p>
        <p className="text-xs text-slate-600">Invite links coming soon</p>
      </div>
    </aside>
  )
}
