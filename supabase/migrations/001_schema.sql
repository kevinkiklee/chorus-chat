-- Enable pgvector
create extension if not exists vector;

-- User profiles (extends Supabase Auth users)
create table user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  role text,
  background text,
  goals text,
  updated_at timestamptz default now() not null
);

-- Groups (shared workspaces)
create table groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz default now() not null
);

-- Group memberships
create table group_memberships (
  group_id uuid references groups(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz default now() not null,
  primary key (group_id, user_id)
);

-- Channels (topics within a group)
create table channels (
  id uuid primary key default gen_random_uuid(),
  group_id uuid references groups(id) on delete cascade not null,
  name text not null,
  description text,
  created_at timestamptz default now() not null
);

-- Messages (human and AI)
create table messages (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid references channels(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete set null,
  content text not null,
  role text not null default 'human' check (role in ('human', 'assistant')),
  ai_provider text,
  created_at timestamptz default now() not null
);

-- Vector memory store (scoped per channel)
create table memories (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid references channels(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete set null,
  content text not null,
  embedding vector(768),
  created_at timestamptz default now() not null
);

-- AI provider settings (per group)
create table ai_provider_settings (
  group_id uuid primary key references groups(id) on delete cascade,
  provider text not null default 'google' check (provider in ('google', 'anthropic', 'openai')),
  model text not null default 'gemini-2.5-flash',
  updated_at timestamptz default now() not null
);

-- Index for fast vector similarity search
create index on memories using hnsw (embedding vector_cosine_ops);

-- Indexes on FK columns used in RLS policy joins
create index on messages (channel_id);
create index on memories (channel_id);
create index on channels (group_id);
create index on group_memberships (user_id);
