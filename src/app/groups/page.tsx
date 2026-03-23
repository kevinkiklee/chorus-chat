import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getGroups } from '@/lib/db/groups'
import CreateGroupForm from './CreateGroupForm'

export default async function GroupsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const groups = await getGroups(supabase)
  if (groups.length > 0) redirect(`/groups/${groups[0].id}`)

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950">
      <div className="bg-slate-900 rounded-xl p-8 w-full max-w-sm flex flex-col gap-4">
        <h1 className="text-xl font-bold text-white">Create your first group</h1>
        <p className="text-slate-400 text-sm">A group is a shared workspace for your team.</p>
        <CreateGroupForm />
      </div>
    </div>
  )
}
