import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import Sidebar from '@/components/sidebar/Sidebar'

export default async function GroupLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ groupId: string; channelId?: string }>
}) {
  const { groupId, channelId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: group } = await supabase.from('groups').select('*').eq('id', groupId).single()
  if (!group) redirect('/groups')

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar groupId={groupId} groupName={group.name} channelId={channelId ?? ''} />
      <main className="flex-1 flex overflow-hidden">{children}</main>
    </div>
  )
}
