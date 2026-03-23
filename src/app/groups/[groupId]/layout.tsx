import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import Sidebar from '@/components/sidebar/Sidebar'
import RightPanel from '@/components/panel/RightPanel'

export default async function GroupLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ groupId: string }>
}) {
  const { groupId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: group } = await supabase.from('groups').select('*').eq('id', groupId).single()
  if (!group) redirect('/groups')

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar groupId={groupId} groupName={group.name} channelId={''} />
      <main className="flex-1 flex overflow-hidden">{children}</main>
      <RightPanel groupId={groupId} currentUserId={user.id} />
    </div>
  )
}
