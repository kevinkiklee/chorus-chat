import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { embedText } from '@/lib/ai/embed'
import { insertMemory } from '@/lib/db/memories'

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { channelId, content } = await request.json()
  if (!channelId || !content?.trim()) {
    return NextResponse.json({ error: 'channelId and content required' }, { status: 400 })
  }

  // Save message
  const { data: message, error } = await supabase
    .from('messages')
    .insert({ channel_id: channelId, user_id: user.id, content: content.trim(), role: 'human' })
    .select('*, user_profiles(*)')
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Embed and store in memory (non-blocking — don't fail the request if this errors)
  embedText(content.trim())
    .then(embedding => insertMemory({ channelId, userId: user.id, content: content.trim(), embedding }))
    .catch(err => console.error('Memory insert failed:', err))

  return NextResponse.json(message)
}
