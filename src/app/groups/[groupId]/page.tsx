import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getChannels } from '@/lib/db/channels'

export default async function GroupPage({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = await params
  const supabase = await createClient()
  const channels = await getChannels(supabase, groupId)

  if (channels.length > 0) redirect(`/groups/${groupId}/${channels[0].id}`)

  return (
    <div className="flex-1 flex items-center justify-center text-slate-400">
      No channels yet. Create one in the sidebar.
    </div>
  )
}
