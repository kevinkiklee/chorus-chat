-- Vector similarity search for memories
create or replace function match_memories(
  query_embedding vector(768),
  match_channel_id uuid,
  match_count int default 10
) returns table (
  id uuid,
  content text,
  display_name text,
  created_at timestamptz,
  similarity float
) language plpgsql security definer as $$
begin
  return query
  select
    m.id,
    m.content,
    coalesce(p.display_name, 'AI') as display_name,
    m.created_at,
    1 - (m.embedding <=> query_embedding) as similarity
  from memories m
  left join user_profiles p on p.user_id = m.user_id
  where m.channel_id = match_channel_id
    and m.embedding is not null
  order by m.embedding <=> query_embedding
  limit match_count;
end;
$$;
