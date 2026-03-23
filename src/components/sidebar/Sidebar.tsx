import { createClient } from '@/lib/supabase/server'
import { getChannels } from '@/lib/db/channels'
import ChannelList from './ChannelList'
import UserInfo from './UserInfo'

type Props = {
  groupId: string
  groupName: string
  channelId: string
}

export default async function Sidebar({ groupId, groupName, channelId }: Props) {
  const supabase = await createClient()
  const channels = await getChannels(supabase, groupId)
  const { data: { user } } = await supabase.auth.getUser()

  return (
    <aside className="w-60 bg-slate-900 flex flex-col h-full shrink-0">
      <div className="px-4 py-3 border-b border-slate-800">
        <h2 className="text-white font-semibold truncate">{groupName}</h2>
      </div>
      <ChannelList groupId={groupId} channels={channels} activeChannelId={channelId} />
      {user && <UserInfo userId={user.id} />}
    </aside>
  )
}
