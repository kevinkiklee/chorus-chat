-- Fix match_memories to work when called from service role context.
-- The auth.uid() guard always returns null for service role calls,
-- causing the function to return zero rows. Channel-scoping is sufficient
-- since this function is only called from trusted server-side routes.

drop function if exists match_memories(vector(768), uuid, int);

create or replace function match_memories(
  query_embedding vector(768),
  match_channel_id uuid,
  match_count int default 10
)
returns table (
  id uuid,
  content text,
  display_name text,
  created_at timestamptz,
  similarity float
)
language sql
security definer
set search_path = public, auth
as $$
  select
    m.id,
    m.content,
    up.display_name,
    m.created_at,
    1 - (m.embedding <=> query_embedding) as similarity
  from memories m
  left join user_profiles up on up.user_id = m.user_id
  where m.channel_id = match_channel_id
  order by m.embedding <=> query_embedding
  limit match_count;
$$;
