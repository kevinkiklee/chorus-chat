import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getRecentMessages } from '@/lib/db/messages'
import { getProfile } from '@/lib/db/profiles'
import ChatView from '@/components/chat/ChatView'
import RightPanel from '@/components/panel/RightPanel'

export default async function ChannelPage({
  params,
}: {
  params: Promise<{ groupId: string; channelId: string }>
}) {
  const { groupId, channelId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [messages, profile, aiSettings, channel] = await Promise.all([
    getRecentMessages(supabase, channelId),
    getProfile(supabase, user.id),
    supabase.from('ai_provider_settings').select('*').eq('group_id', groupId).single(),
    supabase.from('channels').select('name').eq('id', channelId).single(),
  ])

  if (!profile) redirect('/onboarding')

  const aiProvider = aiSettings.data?.provider ?? 'google'

  return (
    <>
      <div className="flex-1 flex flex-col overflow-hidden border-r border-slate-800">
        <div className="px-4 py-3 border-b border-slate-800">
          <h2 className="text-white font-semibold"># {channel.data?.name}</h2>
        </div>
        <ChatView
          initialMessages={messages}
          channelId={channelId}
          groupId={groupId}
          currentUser={{ id: user.id, display_name: profile.display_name }}
          aiProvider={aiProvider}
        />
      </div>
      <RightPanel groupId={groupId} currentUserId={user.id} />
    </>
  )
}
