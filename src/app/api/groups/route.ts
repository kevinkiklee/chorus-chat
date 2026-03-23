import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { name, description } = await request.json()
  if (!name?.trim()) return NextResponse.json({ error: 'Name required' }, { status: 400 })

  // Create group
  const { data: group, error: groupErr } = await supabase
    .from('groups')
    .insert({ name: name.trim(), description: description?.trim() || null, created_by: user.id })
    .select()
    .single()
  if (groupErr) return NextResponse.json({ error: groupErr.message }, { status: 500 })

  // Add creator as owner
  const { error: memberErr } = await supabase
    .from('group_memberships')
    .insert({ group_id: group.id, user_id: user.id, role: 'owner' })
  if (memberErr) return NextResponse.json({ error: memberErr.message }, { status: 500 })

  // Default channel
  const { data: channel, error: channelErr } = await supabase
    .from('channels')
    .insert({ group_id: group.id, name: 'general', description: 'General discussion' })
    .select()
    .single()
  if (channelErr) return NextResponse.json({ error: channelErr.message }, { status: 500 })

  // Default AI settings (non-critical — log but don't fail if this errors)
  const { error: aiErr } = await supabase.from('ai_provider_settings').insert({
    group_id: group.id,
    provider: 'google',
    model: 'gemini-2.5-flash',
  })
  if (aiErr) console.error('Failed to insert AI settings:', aiErr.message)

  return NextResponse.json({ group, channel })
}
