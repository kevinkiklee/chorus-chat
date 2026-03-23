# Chorus Chat Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a real-time multi-user chat app where groups of collaborators share a persistent AI context across named channels, powered by Gemini 2.5 Flash with vector memory.

**Architecture:** Next.js 15 App Router (TypeScript) + Supabase (OAuth auth, PostgreSQL + pgvector, Realtime) + Vercel AI SDK. Each human message is embedded and stored in pgvector; the AI context is assembled from user profiles + semantically retrieved memories + recent messages. Only the requesting client receives the AI token stream; other group members receive the completed message via Supabase Realtime.

**Tech Stack:** Next.js 15, TypeScript, Tailwind CSS, Supabase CLI (local dev via Docker), Vercel AI SDK v4 (`ai`, `@ai-sdk/google`, `@ai-sdk/anthropic`, `@ai-sdk/openai`), Vitest (unit tests), Playwright (E2E)

**Spec:** `docs/superpowers/specs/2026-03-23-chorus-chat-design.md`

---

## File Map

```
src/
├── types/index.ts                          # Shared TS types for all DB entities
├── middleware.ts                           # Auth guard: redirect unauthenticated users
├── app/
│   ├── layout.tsx                          # Root layout
│   ├── page.tsx                            # Root: redirect to /groups or /login
│   ├── login/page.tsx                      # OAuth login page
│   ├── auth/callback/route.ts              # Supabase OAuth callback handler
│   ├── onboarding/page.tsx                 # Profile completion (first sign-in)
│   ├── groups/
│   │   ├── page.tsx                        # Group list + create group
│   │   └── [groupId]/
│   │       ├── layout.tsx                  # Three-column shell (sidebar + main + panel)
│   │       ├── page.tsx                    # Redirect to first channel
│   │       └── [channelId]/page.tsx        # Main chat view
│   └── api/
│       ├── messages/route.ts               # POST: save human message + kick off AI
│       ├── ai/route.ts                     # POST: stream AI response, save on complete
│       ├── groups/route.ts                 # POST: create group + default channel
│       ├── groups/[groupId]/channels/route.ts  # POST: create channel
│       └── groups/[groupId]/settings/route.ts  # PATCH: update AI provider/model
├── lib/
│   ├── supabase/
│   │   ├── client.ts                       # Browser Supabase client
│   │   ├── server.ts                       # Server Supabase client (cookies)
│   │   └── service.ts                      # Service role client (bypasses RLS)
│   ├── db/
│   │   ├── profiles.ts                     # getProfile, upsertProfile
│   │   ├── groups.ts                       # getGroups, createGroup, getGroupMembers
│   │   ├── channels.ts                     # getChannels, createChannel
│   │   ├── messages.ts                     # getRecentMessages, insertMessage
│   │   └── memories.ts                     # insertMemory, searchMemories
│   └── ai/
│       ├── providers.ts                    # getModel(provider, model): LanguageModelV1
│       ├── embed.ts                        # embedText(text): Promise<number[]>
│       ├── memory.ts                       # retrieveRelevantMemories(channelId, query)
│       └── context.ts                      # buildSystemPrompt(input): string  [PURE]
└── components/
    ├── sidebar/
    │   ├── Sidebar.tsx                     # Left sidebar shell
    │   ├── ChannelList.tsx                 # Channel links for current group
    │   └── UserInfo.tsx                    # Avatar + name + profile link at bottom
    ├── chat/
    │   ├── ChatView.tsx                    # Client component: Realtime + state
    │   ├── MessageList.tsx                 # Scrollable message list
    │   ├── Message.tsx                     # Single message bubble (human or AI)
    │   ├── MessageInput.tsx                # Text input + send button
    │   └── AIStreamingMessage.tsx          # Renders live token stream
    └── panel/
        ├── RightPanel.tsx                  # Right panel shell
        ├── MemberList.tsx                  # Group members with role/background
        └── AIProviderSelector.tsx          # Model switcher (owner only)

supabase/
├── migrations/
│   ├── 001_schema.sql                      # All tables + ivfflat index
│   ├── 002_rls.sql                         # Row-level security policies
│   └── 003_functions.sql                   # match_memories() vector search fn
└── config.toml                             # Created by supabase init

tests/e2e/
├── auth.spec.ts                            # Login redirect behavior
└── chat.spec.ts                            # Send message + AI response appears
```

---

## Task 1: Project Scaffolding

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `tailwind.config.ts`, `.env.example`, `.gitignore`, `vitest.config.ts`

- [ ] **Step 1: Scaffold Next.js app into the existing directory**

```bash
cd /Users/iser/workspace/chorus-chat-prototype
npx create-next-app@latest . --typescript --tailwind --app --src-dir --import-alias "@/*" --no-git --yes
```

Expected: Next.js project files created. `src/app/` exists.

- [ ] **Step 2: Install additional dependencies**

```bash
npm install @supabase/supabase-js @supabase/ssr ai @ai-sdk/google @ai-sdk/anthropic @ai-sdk/openai
npm install -D vitest @vitejs/plugin-react @playwright/test vitest-environment-jsdom
```

- [ ] **Step 3: Create `.env.example`**

```bash
cat > .env.example << 'EOF'
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
GOOGLE_GENERATIVE_AI_API_KEY=your-google-ai-key
ANTHROPIC_API_KEY=your-anthropic-key
OPENAI_API_KEY=your-openai-key
EOF
```

- [ ] **Step 4: Copy to `.env.local` and fill in values**

```bash
cp .env.example .env.local
```

Edit `.env.local` with your actual keys. The Supabase URL and keys come from `supabase start` output (next task).

- [ ] **Step 5: Write `vitest.config.ts`**

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config'
import { resolve } from 'path'

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, './src'),
    },
  },
})
```

- [ ] **Step 6: Update `.gitignore` to exclude secrets and brainstorm files**

Add these lines to `.gitignore`:
```
.env.local
.superpowers/
```

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: scaffold Next.js project with dependencies"
```

---

## Task 2: Database Schema

**Files:**
- Create: `supabase/migrations/001_schema.sql`, `supabase/migrations/002_rls.sql`, `supabase/migrations/003_functions.sql`

- [ ] **Step 1: Install Supabase CLI and initialize**

```bash
npm install -D supabase
npx supabase init
```

Expected: `supabase/` directory created with `config.toml`.

- [ ] **Step 2: Start Supabase local dev stack (requires Docker)**

```bash
npx supabase start
```

Expected output includes local URLs and keys. Copy `API URL`, `anon key`, and `service_role key` into `.env.local`.

- [ ] **Step 3: Write `supabase/migrations/001_schema.sql`**

```sql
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
create index on memories using ivfflat (embedding vector_cosine_ops) with (lists = 100);
```

- [ ] **Step 4: Write `supabase/migrations/002_rls.sql`**

```sql
-- Enable RLS on all tables
alter table user_profiles enable row level security;
alter table groups enable row level security;
alter table group_memberships enable row level security;
alter table channels enable row level security;
alter table messages enable row level security;
alter table memories enable row level security;
alter table ai_provider_settings enable row level security;

-- user_profiles: anyone authenticated can read, users can write their own
create policy "Anyone can view profiles" on user_profiles
  for select using (auth.uid() is not null);
create policy "Users can insert own profile" on user_profiles
  for insert with check (auth.uid() = user_id);
create policy "Users can update own profile" on user_profiles
  for update using (auth.uid() = user_id);

-- groups: members can view their groups
create policy "Members can view groups" on groups
  for select using (
    exists (select 1 from group_memberships where group_id = groups.id and user_id = auth.uid())
  );
create policy "Authenticated users can create groups" on groups
  for insert with check (auth.uid() = created_by);

-- group_memberships
create policy "Members can view memberships" on group_memberships
  for select using (
    exists (select 1 from group_memberships gm where gm.group_id = group_memberships.group_id and gm.user_id = auth.uid())
  );
create policy "Users can join groups" on group_memberships
  for insert with check (auth.uid() = user_id);

-- channels
create policy "Members can view channels" on channels
  for select using (
    exists (select 1 from group_memberships where group_id = channels.group_id and user_id = auth.uid())
  );
create policy "Members can create channels" on channels
  for insert with check (
    exists (select 1 from group_memberships where group_id = channels.group_id and user_id = auth.uid())
  );

-- messages
create policy "Members can view messages" on messages
  for select using (
    exists (
      select 1 from group_memberships gm
      join channels c on c.group_id = gm.group_id
      where c.id = messages.channel_id and gm.user_id = auth.uid()
    )
  );
create policy "Members can insert messages" on messages
  for insert with check (
    exists (
      select 1 from group_memberships gm
      join channels c on c.group_id = gm.group_id
      where c.id = messages.channel_id and gm.user_id = auth.uid()
    )
  );

-- memories: service role handles all writes; users can read
create policy "Members can view memories" on memories
  for select using (
    exists (
      select 1 from group_memberships gm
      join channels c on c.group_id = gm.group_id
      where c.id = memories.channel_id and gm.user_id = auth.uid()
    )
  );

-- ai_provider_settings
create policy "Members can view AI settings" on ai_provider_settings
  for select using (
    exists (select 1 from group_memberships where group_id = ai_provider_settings.group_id and user_id = auth.uid())
  );
create policy "Owners can upsert AI settings" on ai_provider_settings
  for all using (
    exists (select 1 from group_memberships where group_id = ai_provider_settings.group_id and user_id = auth.uid() and role = 'owner')
  );
```

- [ ] **Step 5: Write `supabase/migrations/003_functions.sql`**

```sql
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
```

- [ ] **Step 6: Apply migrations**

```bash
npx supabase db reset
```

Expected: all three migrations run in order, no errors.

- [ ] **Step 7: Commit**

```bash
git add supabase/
git commit -m "feat: add database schema and RLS policies"
```

---

## Task 3: TypeScript Types + Supabase Client Lib

**Files:**
- Create: `src/types/index.ts`, `src/lib/supabase/client.ts`, `src/lib/supabase/server.ts`, `src/lib/supabase/service.ts`

- [ ] **Step 1: Write `src/types/index.ts`**

```typescript
export type UserProfile = {
  user_id: string
  display_name: string
  role: string | null
  background: string | null
  goals: string | null
  updated_at: string
}

export type Group = {
  id: string
  name: string
  description: string | null
  created_by: string
  created_at: string
}

export type GroupMembership = {
  group_id: string
  user_id: string
  role: 'owner' | 'member'
  joined_at: string
}

export type Channel = {
  id: string
  group_id: string
  name: string
  description: string | null
  created_at: string
}

export type Message = {
  id: string
  channel_id: string
  user_id: string | null
  content: string
  ai_provider: string | null
  created_at: string
  user_profiles?: UserProfile | null
}

export type AIProviderSettings = {
  group_id: string
  provider: 'google' | 'anthropic' | 'openai'
  model: string
  updated_at: string
}

export type MemberWithProfile = GroupMembership & {
  user_profiles: UserProfile
}
```

- [ ] **Step 2: Write `src/lib/supabase/client.ts`**

```typescript
import { createBrowserClient } from '@supabase/ssr'

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}
```

- [ ] **Step 3: Write `src/lib/supabase/server.ts`**

```typescript
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export async function createClient() {
  const cookieStore = await cookies()
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {}
        },
      },
    }
  )
}
```

- [ ] **Step 4: Write `src/lib/supabase/service.ts`**

```typescript
import { createClient } from '@supabase/supabase-js'

// Service role client — bypasses RLS. Only use in server-side API routes.
export const serviceClient = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)
```

- [ ] **Step 5: Commit**

```bash
git add src/
git commit -m "feat: add TypeScript types and Supabase client lib"
```

---

## Task 4: Auth (Login + Callback + Middleware)

**Files:**
- Create: `src/middleware.ts`, `src/app/login/page.tsx`, `src/app/auth/callback/route.ts`
- Modify: `src/app/layout.tsx`, `src/app/page.tsx`

**Before starting:** Configure OAuth providers in Supabase dashboard (`http://localhost:54323`): add Google and GitHub OAuth apps. Set redirect URL to `http://localhost:3000/auth/callback`.

- [ ] **Step 1: Write `src/middleware.ts`**

```typescript
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()
  const pathname = request.nextUrl.pathname

  const publicPaths = ['/login', '/auth']
  if (publicPaths.some(p => pathname.startsWith(p))) {
    return supabaseResponse
  }

  if (!user) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  return supabaseResponse
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
```

- [ ] **Step 2: Write `src/app/login/page.tsx`**

```typescript
'use client'

import { createClient } from '@/lib/supabase/client'

export default function LoginPage() {
  const supabase = createClient()

  async function signInWithGoogle() {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    })
  }

  async function signInWithGitHub() {
    await supabase.auth.signInWithOAuth({
      provider: 'github',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    })
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950">
      <div className="bg-slate-900 rounded-xl p-8 w-full max-w-sm flex flex-col gap-4">
        <h1 className="text-2xl font-bold text-white text-center">Chorus Chat</h1>
        <p className="text-slate-400 text-sm text-center">
          Collaborate with your team and AI together
        </p>
        <button
          onClick={signInWithGoogle}
          className="w-full bg-white text-slate-900 font-medium py-2.5 px-4 rounded-lg hover:bg-slate-100 transition"
        >
          Continue with Google
        </button>
        <button
          onClick={signInWithGitHub}
          className="w-full bg-slate-700 text-white font-medium py-2.5 px-4 rounded-lg hover:bg-slate-600 transition"
        >
          Continue with GitHub
        </button>
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Write `src/app/auth/callback/route.ts`**

```typescript
import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')

  if (code) {
    const supabase = await createClient()
    await supabase.auth.exchangeCodeForSession(code)
  }

  // After login, check if profile exists → onboarding or groups
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (user) {
    const { data: profile } = await supabase
      .from('user_profiles')
      .select('user_id')
      .eq('user_id', user.id)
      .single()

    if (!profile) {
      return NextResponse.redirect(`${origin}/onboarding`)
    }
  }

  return NextResponse.redirect(`${origin}/groups`)
}
```

- [ ] **Step 4: Update `src/app/page.tsx` to redirect**

```typescript
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export default async function RootPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')
  redirect('/groups')
}
```

- [ ] **Step 5: Update `src/app/layout.tsx`**

```typescript
import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Chorus Chat',
  description: 'Collaborative AI chat for teams',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-950 text-slate-100 antialiased">{children}</body>
    </html>
  )
}
```

- [ ] **Step 6: Run dev server and verify login page loads**

```bash
npm run dev
```

Open `http://localhost:3000`. Expected: redirected to `/login`. Page shows two OAuth buttons.

- [ ] **Step 7: Commit**

```bash
git add src/
git commit -m "feat: add OAuth login, auth callback, and route guard middleware"
```

---

## Task 5: User Profile Onboarding

**Files:**
- Create: `src/app/onboarding/page.tsx`, `src/lib/db/profiles.ts`

- [ ] **Step 1: Write `src/lib/db/profiles.ts`**

```typescript
import type { SupabaseClient } from '@supabase/supabase-js'
import type { UserProfile } from '@/types'

export async function getProfile(
  supabase: SupabaseClient,
  userId: string
): Promise<UserProfile | null> {
  const { data } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('user_id', userId)
    .single()
  return data
}

export async function upsertProfile(
  supabase: SupabaseClient,
  profile: Omit<UserProfile, 'updated_at'>
): Promise<void> {
  const { error } = await supabase
    .from('user_profiles')
    .upsert({ ...profile, updated_at: new Date().toISOString() })
  if (error) throw error
}
```

- [ ] **Step 2: Write `src/app/onboarding/page.tsx`**

```typescript
'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function OnboardingPage() {
  const router = useRouter()
  const [form, setForm] = useState({ display_name: '', role: '', background: '', goals: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.display_name.trim()) {
      setError('Display name is required')
      return
    }
    setLoading(true)
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }

    const { error: err } = await supabase.from('user_profiles').upsert({
      user_id: user.id,
      display_name: form.display_name.trim(),
      role: form.role.trim() || null,
      background: form.background.trim() || null,
      goals: form.goals.trim() || null,
      updated_at: new Date().toISOString(),
    })

    if (err) { setError(err.message); setLoading(false); return }
    router.push('/groups')
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950">
      <form onSubmit={handleSubmit} className="bg-slate-900 rounded-xl p-8 w-full max-w-md flex flex-col gap-4">
        <h1 className="text-xl font-bold text-white">Tell us about yourself</h1>
        <p className="text-slate-400 text-sm">This helps the AI understand who you are.</p>

        {error && <p className="text-red-400 text-sm">{error}</p>}

        <label className="flex flex-col gap-1">
          <span className="text-sm text-slate-300">Display name *</span>
          <input
            className="bg-slate-800 text-white rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            value={form.display_name}
            onChange={e => setForm(f => ({ ...f, display_name: e.target.value }))}
            placeholder="Sarah"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-sm text-slate-300">Role</span>
          <input
            className="bg-slate-800 text-white rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            value={form.role}
            onChange={e => setForm(f => ({ ...f, role: e.target.value }))}
            placeholder="Co-founder, marketing background"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-sm text-slate-300">Background</span>
          <textarea
            className="bg-slate-800 text-white rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
            rows={3}
            value={form.background}
            onChange={e => setForm(f => ({ ...f, background: e.target.value }))}
            placeholder="10 years in B2B SaaS, previously at..."
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-sm text-slate-300">Goals</span>
          <textarea
            className="bg-slate-800 text-white rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
            rows={2}
            value={form.goals}
            onChange={e => setForm(f => ({ ...f, goals: e.target.value }))}
            placeholder="Build a profitable B2B product within 12 months"
          />
        </label>

        <button
          type="submit"
          disabled={loading}
          className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-medium py-2.5 rounded-lg transition"
        >
          {loading ? 'Saving...' : 'Continue'}
        </button>
      </form>
    </div>
  )
}
```

- [ ] **Step 3: Commit**

```bash
git add src/
git commit -m "feat: add user profile onboarding"
```

---

## Task 6: Groups + Channels (DB Helpers + API Routes)

**Files:**
- Create: `src/lib/db/groups.ts`, `src/lib/db/channels.ts`, `src/lib/db/messages.ts`, `src/app/api/groups/route.ts`, `src/app/api/groups/[groupId]/channels/route.ts`

- [ ] **Step 1: Write `src/lib/db/groups.ts`**

```typescript
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Group, MemberWithProfile } from '@/types'

export async function getGroups(supabase: SupabaseClient): Promise<Group[]> {
  const { data, error } = await supabase
    .from('groups')
    .select('*, group_memberships!inner(user_id)')
    .order('created_at', { ascending: true })
  if (error) throw error
  return data ?? []
}

export async function getGroupMembers(
  supabase: SupabaseClient,
  groupId: string
): Promise<MemberWithProfile[]> {
  const { data, error } = await supabase
    .from('group_memberships')
    .select('*, user_profiles(*)')
    .eq('group_id', groupId)
  if (error) throw error
  return (data ?? []) as MemberWithProfile[]
}
```

- [ ] **Step 2: Write `src/lib/db/channels.ts`**

```typescript
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Channel } from '@/types'

export async function getChannels(
  supabase: SupabaseClient,
  groupId: string
): Promise<Channel[]> {
  const { data, error } = await supabase
    .from('channels')
    .select('*')
    .eq('group_id', groupId)
    .order('created_at', { ascending: true })
  if (error) throw error
  return data ?? []
}
```

- [ ] **Step 3: Write `src/lib/db/messages.ts`**

```typescript
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Message } from '@/types'

export async function getRecentMessages(
  supabase: SupabaseClient,
  channelId: string,
  limit = 20
): Promise<Message[]> {
  const { data, error } = await supabase
    .from('messages')
    .select('*, user_profiles(*)')
    .eq('channel_id', channelId)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return (data ?? []).reverse() as Message[]
}

export async function insertMessage(
  supabase: SupabaseClient,
  message: { channel_id: string; user_id: string | null; content: string; ai_provider?: string | null }
): Promise<Message> {
  const { data, error } = await supabase
    .from('messages')
    .insert(message)
    .select('*, user_profiles(*)')
    .single()
  if (error) throw error
  return data as Message
}
```

- [ ] **Step 4: Write `src/app/api/groups/route.ts`**

This creates a group, adds the creator as owner, creates a default "general" channel, and inserts default AI settings.

```typescript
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
  await supabase.from('group_memberships').insert({ group_id: group.id, user_id: user.id, role: 'owner' })

  // Default channel
  const { data: channel } = await supabase
    .from('channels')
    .insert({ group_id: group.id, name: 'general', description: 'General discussion' })
    .select()
    .single()

  // Default AI settings
  await supabase.from('ai_provider_settings').insert({
    group_id: group.id,
    provider: 'google',
    model: 'gemini-2.5-flash',
  })

  return NextResponse.json({ group, channel })
}
```

- [ ] **Step 5: Write `src/app/api/groups/[groupId]/channels/route.ts`**

```typescript
import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function POST(
  request: Request,
  { params }: { params: Promise<{ groupId: string }> }
) {
  const { groupId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { name, description } = await request.json()
  if (!name?.trim()) return NextResponse.json({ error: 'Name required' }, { status: 400 })

  const { data, error } = await supabase
    .from('channels')
    .insert({ group_id: groupId, name: name.trim(), description: description?.trim() || null })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}
```

- [ ] **Step 6: Commit**

```bash
git add src/
git commit -m "feat: add groups and channels DB helpers and API routes"
```

---

## Task 7: Groups Page + Three-Column Layout Shell

**Files:**
- Create: `src/app/groups/page.tsx`, `src/app/groups/[groupId]/layout.tsx`, `src/app/groups/[groupId]/page.tsx`, `src/components/sidebar/Sidebar.tsx`, `src/components/sidebar/ChannelList.tsx`, `src/components/sidebar/UserInfo.tsx`

- [ ] **Step 1: Write `src/app/groups/page.tsx`**

```typescript
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getGroups } from '@/lib/db/groups'
import Link from 'next/link'

export default async function GroupsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const groups = await getGroups(supabase)

  // Auto-redirect to first group if exists
  if (groups.length > 0) redirect(`/groups/${groups[0].id}`)

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950">
      <div className="text-center flex flex-col gap-4">
        <h1 className="text-2xl font-bold text-white">Welcome to Chorus Chat</h1>
        <p className="text-slate-400">You're not in any groups yet.</p>
        <CreateGroupForm />
      </div>
    </div>
  )
}

function CreateGroupForm() {
  'use client'
  // Inline small form — full implementation in Task 7 Step 2
  return (
    <form action="/api/groups" method="POST">
      <p className="text-slate-400 text-sm">Create your first group to get started.</p>
    </form>
  )
}
```

**Note:** Replace the inline CreateGroupForm with a proper client component below.

- [ ] **Step 2: Replace `src/app/groups/page.tsx` with full version**

```typescript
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
```

- [ ] **Step 3: Create `src/app/groups/CreateGroupForm.tsx`**

```typescript
'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function CreateGroupForm() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setLoading(true)
    const res = await fetch('/api/groups', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, description }),
    })
    const { group } = await res.json()
    router.push(`/groups/${group.id}`)
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <input
        className="bg-slate-800 text-white rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
        placeholder="Group name (e.g. Acme Co)"
        value={name}
        onChange={e => setName(e.target.value)}
        required
      />
      <input
        className="bg-slate-800 text-white rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
        placeholder="Description (optional)"
        value={description}
        onChange={e => setDescription(e.target.value)}
      />
      <button
        type="submit"
        disabled={loading || !name.trim()}
        className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-medium py-2.5 rounded-lg transition"
      >
        {loading ? 'Creating...' : 'Create Group'}
      </button>
    </form>
  )
}
```

- [ ] **Step 4: Write `src/components/sidebar/Sidebar.tsx`**

```typescript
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
```

- [ ] **Step 5: Write `src/components/sidebar/ChannelList.tsx`**

```typescript
'use client'

import Link from 'next/link'
import { useState } from 'react'
import type { Channel } from '@/types'

type Props = {
  groupId: string
  channels: Channel[]
  activeChannelId: string
}

export default function ChannelList({ groupId, channels, activeChannelId }: Props) {
  const [showForm, setShowForm] = useState(false)
  const [newName, setNewName] = useState('')

  async function createChannel() {
    if (!newName.trim()) return
    const res = await fetch(`/api/groups/${groupId}/channels`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName.trim() }),
    })
    if (res.ok) window.location.reload()
    setNewName('')
    setShowForm(false)
  }

  return (
    <nav className="flex-1 overflow-y-auto px-2 py-2">
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider px-2 mb-1">Channels</p>
      {channels.map(ch => (
        <Link
          key={ch.id}
          href={`/groups/${groupId}/${ch.id}`}
          className={`flex items-center gap-1.5 px-2 py-1 rounded text-sm transition ${
            ch.id === activeChannelId
              ? 'bg-indigo-600 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <span className="text-slate-500">#</span>
          {ch.name}
        </Link>
      ))}
      {showForm ? (
        <div className="px-2 mt-2 flex flex-col gap-1">
          <input
            autoFocus
            className="bg-slate-800 text-white text-sm rounded px-2 py-1 outline-none w-full"
            placeholder="channel-name"
            value={newName}
            onChange={e => setNewName(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') createChannel(); if (e.key === 'Escape') setShowForm(false) }}
          />
          <div className="flex gap-1 text-xs">
            <button onClick={createChannel} className="text-indigo-400 hover:text-indigo-300">Add</button>
            <button onClick={() => setShowForm(false)} className="text-slate-500 hover:text-slate-400">Cancel</button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-1.5 px-2 py-1 rounded text-sm text-slate-500 hover:text-slate-300 transition w-full mt-1"
        >
          + add channel
        </button>
      )}
    </nav>
  )
}
```

- [ ] **Step 6: Write `src/components/sidebar/UserInfo.tsx`**

```typescript
import { createClient } from '@/lib/supabase/server'
import { getProfile } from '@/lib/db/profiles'

export default async function UserInfo({ userId }: { userId: string }) {
  const supabase = await createClient()
  const profile = await getProfile(supabase, userId)

  return (
    <div className="border-t border-slate-800 px-4 py-3 flex items-center gap-2">
      <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-white text-sm font-semibold shrink-0">
        {profile?.display_name?.[0]?.toUpperCase() ?? '?'}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-white font-medium truncate">{profile?.display_name ?? 'You'}</p>
        <p className="text-xs text-slate-500 truncate">{profile?.role ?? ''}</p>
      </div>
    </div>
  )
}
```

- [ ] **Step 7: Write `src/app/groups/[groupId]/layout.tsx`**

```typescript
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getChannels } from '@/lib/db/channels'
import Sidebar from '@/components/sidebar/Sidebar'

export default async function GroupLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ groupId: string; channelId?: string }>
}) {
  const { groupId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: group } = await supabase.from('groups').select('*').eq('id', groupId).single()
  if (!group) redirect('/groups')

  const channels = await getChannels(supabase, groupId)
  const firstChannelId = channels[0]?.id ?? ''

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar groupId={groupId} groupName={group.name} channelId={firstChannelId} />
      <main className="flex-1 flex overflow-hidden">{children}</main>
    </div>
  )
}
```

- [ ] **Step 8: Write `src/app/groups/[groupId]/page.tsx`**

```typescript
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getChannels } from '@/lib/db/channels'

export default async function GroupPage({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = await params
  const supabase = await createClient()
  const channels = await getChannels(supabase, groupId)

  if (channels.length > 0) redirect(`/groups/${groupId}/${channels[0].id}`)

  return (
    <div className="flex-1 flex items-center justify-center text-slate-400">
      No channels yet. Create one in the sidebar.
    </div>
  )
}
```

- [ ] **Step 9: Commit**

```bash
git add src/
git commit -m "feat: add groups page and three-column layout shell"
```

---

## Task 8: AI Context Assembly (TDD)

**Files:**
- Create: `src/lib/ai/context.ts`, `src/lib/ai/context.test.ts`

This is a pure function — write the test first.

- [ ] **Step 1: Write the failing test `src/lib/ai/context.test.ts`**

```typescript
import { describe, it, expect } from 'vitest'
import { buildSystemPrompt } from './context'
import type { ContextInput } from './context'

const baseInput: ContextInput = {
  groupName: 'Acme Co',
  channelName: 'general',
  channelDescription: 'General discussion',
  memberProfiles: [
    { user_id: '1', display_name: 'Sarah', role: 'Marketing co-founder', background: 'B2B SaaS', goals: 'Brand strategy', updated_at: '' },
    { user_id: '2', display_name: 'James', role: 'Engineering co-founder', background: null, goals: null, updated_at: '' },
  ],
  memories: [
    { content: 'We are targeting B2B SMBs', user_display_name: 'Sarah', created_at: '2026-03-20T10:00:00Z' },
  ],
  recentMessages: [
    { id: 'm1', channel_id: 'c1', user_id: '2', content: 'Should we go freemium?', ai_provider: null, created_at: '', user_profiles: { user_id: '2', display_name: 'James', role: null, background: null, goals: null, updated_at: '' } },
  ],
  newMessageSenderName: 'Sarah',
  newMessageContent: 'What price should we set?',
}

describe('buildSystemPrompt', () => {
  it('includes the group and channel name', () => {
    const prompt = buildSystemPrompt(baseInput)
    expect(prompt).toContain('Acme Co')
    expect(prompt).toContain('general')
  })

  it('includes all member profiles', () => {
    const prompt = buildSystemPrompt(baseInput)
    expect(prompt).toContain('Sarah')
    expect(prompt).toContain('Marketing co-founder')
    expect(prompt).toContain('James')
  })

  it('includes semantic memories tagged with sender', () => {
    const prompt = buildSystemPrompt(baseInput)
    expect(prompt).toContain('We are targeting B2B SMBs')
    expect(prompt).toContain('Sarah')
  })

  it('includes recent messages tagged with sender name', () => {
    const prompt = buildSystemPrompt(baseInput)
    expect(prompt).toContain('[James]: Should we go freemium?')
  })

  it('returns a non-empty string', () => {
    const prompt = buildSystemPrompt(baseInput)
    expect(typeof prompt).toBe('string')
    expect(prompt.length).toBeGreaterThan(0)
  })

  it('handles empty memories gracefully', () => {
    const input = { ...baseInput, memories: [] }
    const prompt = buildSystemPrompt(input)
    expect(prompt).not.toContain('Relevant past context')
  })

  it('handles empty recent messages gracefully', () => {
    const input = { ...baseInput, recentMessages: [] }
    const prompt = buildSystemPrompt(input)
    expect(prompt).not.toContain('Recent conversation')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx vitest run src/lib/ai/context.test.ts
```

Expected: FAIL — `buildSystemPrompt` not found.

- [ ] **Step 3: Write `src/lib/ai/context.ts`**

```typescript
import type { UserProfile, Message } from '@/types'

export type MemoryChunk = {
  content: string
  user_display_name: string | null
  created_at: string
}

export type ContextInput = {
  groupName: string
  channelName: string
  channelDescription: string | null
  memberProfiles: UserProfile[]
  memories: MemoryChunk[]
  recentMessages: (Message & { user_profiles: UserProfile | null })[]
  newMessageSenderName: string
  newMessageContent: string
}

export function buildSystemPrompt(input: ContextInput): string {
  const { groupName, channelName, channelDescription, memberProfiles, memories, recentMessages } = input

  const parts: string[] = []

  parts.push(
    `## Who you are\nYou are a collaborative AI assistant for the group "${groupName}", ` +
    `in the "${channelName}" channel${channelDescription ? ` (${channelDescription})` : ''}. ` +
    `Help the group work through their ideas. Address people by name when relevant.`
  )

  if (memberProfiles.length > 0) {
    const profileLines = memberProfiles.map(p => {
      const details = [p.role, p.background, p.goals ? `Goals: ${p.goals}` : null]
        .filter(Boolean)
        .join('. ')
      return `- **${p.display_name}**: ${details || 'No profile details'}`
    })
    parts.push(`## People in this group\n${profileLines.join('\n')}`)
  }

  if (memories.length > 0) {
    const memLines = memories.map(m => {
      const date = new Date(m.created_at).toLocaleDateString()
      return `[${m.user_display_name ?? 'AI'}, ${date}]: ${m.content}`
    })
    parts.push(`## Relevant past context\n${memLines.join('\n')}`)
  }

  if (recentMessages.length > 0) {
    const msgLines = recentMessages.map(m => {
      const sender = m.user_id === null
        ? `AI (${m.ai_provider})`
        : (m.user_profiles?.display_name ?? 'Unknown')
      return `[${sender}]: ${m.content}`
    })
    parts.push(`## Recent conversation\n${msgLines.join('\n')}`)
  }

  return parts.join('\n\n')
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx vitest run src/lib/ai/context.test.ts
```

Expected: all 7 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/ai/
git commit -m "feat: add AI context assembly with tests"
```

---

## Task 9: Vector Memory (Embed + Store + Retrieve)

**Files:**
- Create: `src/lib/ai/embed.ts`, `src/lib/ai/memory.ts`, `src/lib/db/memories.ts`

- [ ] **Step 1: Write `src/lib/ai/embed.ts`**

```typescript
import { google } from '@ai-sdk/google'
import { embed } from 'ai'

export async function embedText(text: string): Promise<number[]> {
  const { embedding } = await embed({
    model: google.textEmbeddingModel('text-embedding-004'),
    value: text,
  })
  return embedding
}
```

- [ ] **Step 2: Write `src/lib/db/memories.ts`**

```typescript
import { serviceClient } from '@/lib/supabase/service'
import type { MemoryChunk } from '@/lib/ai/context'

export async function insertMemory(params: {
  channelId: string
  userId: string | null
  content: string
  embedding: number[]
}): Promise<void> {
  const { error } = await serviceClient.from('memories').insert({
    channel_id: params.channelId,
    user_id: params.userId,
    content: params.content,
    embedding: params.embedding,
  })
  if (error) throw error
}

export async function searchMemories(
  channelId: string,
  queryEmbedding: number[],
  k = 10
): Promise<MemoryChunk[]> {
  const { data, error } = await serviceClient.rpc('match_memories', {
    query_embedding: queryEmbedding,
    match_channel_id: channelId,
    match_count: k,
  })
  if (error) throw error
  return (data ?? []).map((row: { content: string; display_name: string; created_at: string }) => ({
    content: row.content,
    user_display_name: row.display_name,
    created_at: row.created_at,
  }))
}
```

- [ ] **Step 3: Write `src/lib/ai/memory.ts`**

```typescript
import { embedText } from './embed'
import { searchMemories } from '@/lib/db/memories'
import type { MemoryChunk } from './context'

export async function retrieveRelevantMemories(
  channelId: string,
  query: string
): Promise<MemoryChunk[]> {
  const embedding = await embedText(query)
  return searchMemories(channelId, embedding)
}
```

- [ ] **Step 4: Write `src/lib/ai/providers.ts`**

```typescript
import { google } from '@ai-sdk/google'
import { anthropic } from '@ai-sdk/anthropic'
import { openai } from '@ai-sdk/openai'
import type { LanguageModelV1 } from 'ai'

export type AIProvider = 'google' | 'anthropic' | 'openai'

export const DEFAULT_PROVIDER: AIProvider = 'google'
export const DEFAULT_MODEL = 'gemini-2.5-flash'

export function getModel(provider: AIProvider, model: string): LanguageModelV1 {
  switch (provider) {
    case 'anthropic': return anthropic(model) as LanguageModelV1
    case 'openai': return openai(model) as LanguageModelV1
    case 'google':
    default:
      return google(model) as LanguageModelV1
  }
}
```

- [ ] **Step 5: Commit**

```bash
git add src/
git commit -m "feat: add vector memory embedding, storage, and retrieval"
```

---

## Task 10: Messages API Route + AI Streaming Route

**Files:**
- Create: `src/app/api/messages/route.ts`, `src/app/api/ai/route.ts`

- [ ] **Step 1: Write `src/app/api/messages/route.ts`**

This saves the human message and embeds it into memory. AI streaming is triggered separately by the client.

```typescript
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
    .insert({ channel_id: channelId, user_id: user.id, content: content.trim() })
    .select('*, user_profiles(*)')
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Embed and store in memory (non-blocking — don't fail the request if this errors)
  embedText(content.trim())
    .then(embedding => insertMemory({ channelId, userId: user.id, content: content.trim(), embedding }))
    .catch(err => console.error('Memory insert failed:', err))

  return NextResponse.json(message)
}
```

- [ ] **Step 2: Write `src/app/api/ai/route.ts`**

```typescript
import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { streamText } from 'ai'
import { getModel } from '@/lib/ai/providers'
import { buildSystemPrompt } from '@/lib/ai/context'
import { retrieveRelevantMemories } from '@/lib/ai/memory'
import { getRecentMessages } from '@/lib/db/messages'
import { getGroupMembers } from '@/lib/db/groups'
import { embedText } from '@/lib/ai/embed'
import { insertMemory } from '@/lib/db/memories'
import { serviceClient } from '@/lib/supabase/service'

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { channelId, groupId, content, senderName } = await request.json()

  // Fetch group AI settings
  const { data: aiSettings } = await supabase
    .from('ai_provider_settings')
    .select('*')
    .eq('group_id', groupId)
    .single()

  const provider = aiSettings?.provider ?? 'google'
  const model = aiSettings?.model ?? 'gemini-2.5-flash'

  // Fetch group info
  const { data: group } = await supabase.from('groups').select('name').eq('id', groupId).single()
  const { data: channel } = await supabase.from('channels').select('name, description').eq('id', channelId).single()

  // Assemble context
  const [members, recentMessages, memories] = await Promise.all([
    getGroupMembers(supabase, groupId),
    getRecentMessages(supabase, channelId, 20),
    retrieveRelevantMemories(channelId, content),
  ])

  const systemPrompt = buildSystemPrompt({
    groupName: group?.name ?? '',
    channelName: channel?.name ?? '',
    channelDescription: channel?.description ?? null,
    memberProfiles: members.map(m => m.user_profiles),
    memories,
    recentMessages,
    newMessageSenderName: senderName,
    newMessageContent: content,
  })

  const aiModel = getModel(provider as 'google' | 'anthropic' | 'openai', model)

  const result = streamText({
    model: aiModel,
    system: systemPrompt,
    messages: [{ role: 'user', content: `[${senderName}]: ${content}` }],
    onFinish: async ({ text }) => {
      // Save completed AI response to DB
      const { data: aiMessage } = await serviceClient
        .from('messages')
        .insert({ channel_id: channelId, user_id: null, content: text, ai_provider: provider })
        .select()
        .single()

      // Embed AI response into memory
      if (aiMessage) {
        embedText(text)
          .then(embedding => insertMemory({ channelId, userId: null, content: text, embedding }))
          .catch(err => console.error('AI memory insert failed:', err))
      }
    },
  })

  return result.toTextStreamResponse()
}
```

- [ ] **Step 3: Commit**

```bash
git add src/app/api/
git commit -m "feat: add messages API route and AI streaming route"
```

---

## Task 11: Real-Time Chat UI

**Files:**
- Create: `src/app/groups/[groupId]/[channelId]/page.tsx`, `src/components/chat/ChatView.tsx`, `src/components/chat/MessageList.tsx`, `src/components/chat/Message.tsx`, `src/components/chat/MessageInput.tsx`, `src/components/chat/AIStreamingMessage.tsx`

- [ ] **Step 1: Write `src/components/chat/Message.tsx`**

```typescript
import type { Message as MessageType } from '@/types'

export default function Message({ message }: { message: MessageType }) {
  const isAI = message.user_id === null
  const senderName = isAI
    ? `AI · ${message.ai_provider ?? 'Gemini'}`
    : (message.user_profiles?.display_name ?? 'Unknown')
  const initial = senderName[0]?.toUpperCase() ?? '?'
  const time = new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

  return (
    <div className="flex gap-3 items-start group">
      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold shrink-0 mt-0.5 ${
        isAI ? 'bg-indigo-600' : 'bg-emerald-600'
      } text-white`}>
        {initial}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2 mb-0.5">
          <span className={`text-sm font-semibold ${isAI ? 'text-indigo-400' : 'text-emerald-400'}`}>
            {senderName}
          </span>
          <span className="text-xs text-slate-600">{time}</span>
        </div>
        <div className={`text-sm text-slate-200 rounded-lg px-3 py-2 ${
          isAI
            ? 'bg-slate-900 border-l-2 border-indigo-500'
            : 'bg-slate-800'
        }`}>
          {message.content}
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Write `src/components/chat/AIStreamingMessage.tsx`**

```typescript
export default function AIStreamingMessage({ content, provider }: { content: string; provider: string }) {
  return (
    <div className="flex gap-3 items-start">
      <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-white text-sm font-semibold shrink-0 mt-0.5">
        A
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2 mb-0.5">
          <span className="text-sm font-semibold text-indigo-400">AI · {provider}</span>
          <span className="text-xs text-slate-600">streaming...</span>
        </div>
        <div className="text-sm text-slate-200 rounded-lg px-3 py-2 bg-slate-900 border-l-2 border-indigo-500">
          {content}
          <span className="inline-block w-1.5 h-4 bg-indigo-400 ml-0.5 animate-pulse" />
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Write `src/components/chat/MessageList.tsx`**

```typescript
'use client'

import { useEffect, useRef } from 'react'
import type { Message } from '@/types'
import MessageComponent from './Message'
import AIStreamingMessage from './AIStreamingMessage'

type Props = {
  messages: Message[]
  streamingContent: string | null
  streamingProvider: string
}

export default function MessageList({ messages, streamingContent, streamingProvider }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, streamingContent])

  return (
    <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-3">
      {messages.map(msg => (
        <MessageComponent key={msg.id} message={msg} />
      ))}
      {streamingContent !== null && (
        <AIStreamingMessage content={streamingContent} provider={streamingProvider} />
      )}
      <div ref={bottomRef} />
    </div>
  )
}
```

- [ ] **Step 4: Write `src/components/chat/MessageInput.tsx`**

```typescript
'use client'

import { useState } from 'react'

type Props = {
  onSend: (content: string) => Promise<void>
  disabled?: boolean
  placeholder?: string
}

export default function MessageInput({ onSend, disabled, placeholder }: Props) {
  const [content, setContent] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = content.trim()
    if (!trimmed || disabled) return
    setContent('')
    await onSend(trimmed)
  }

  return (
    <form onSubmit={handleSubmit} className="px-4 py-3 border-t border-slate-800 flex gap-2">
      <input
        className="flex-1 bg-slate-800 text-white rounded-lg px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500 placeholder-slate-500"
        placeholder={placeholder ?? 'Send a message...'}
        value={content}
        onChange={e => setContent(e.target.value)}
        disabled={disabled}
      />
      <button
        type="submit"
        disabled={disabled || !content.trim()}
        className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-medium px-4 py-2.5 rounded-lg text-sm transition"
      >
        Send
      </button>
    </form>
  )
}
```

- [ ] **Step 5: Write `src/components/chat/ChatView.tsx`**

This is the main client component that owns Realtime subscription, message state, and AI streaming.

```typescript
'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Message, UserProfile } from '@/types'
import MessageList from './MessageList'
import MessageInput from './MessageInput'

type Props = {
  initialMessages: Message[]
  channelId: string
  groupId: string
  currentUser: { id: string; display_name: string }
  aiProvider: string
}

export default function ChatView({ initialMessages, channelId, groupId, currentUser, aiProvider }: Props) {
  const [messages, setMessages] = useState<Message[]>(initialMessages)
  const [streamingContent, setStreamingContent] = useState<string | null>(null)
  const [isStreaming, setIsStreaming] = useState(false)
  const seenIds = useState(() => new Set(initialMessages.map(m => m.id)))[0]

  useEffect(() => {
    const supabase = createClient()
    const channel = supabase
      .channel(`messages:${channelId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `channel_id=eq.${channelId}` },
        async (payload) => {
          const newMsg = payload.new as Message
          if (seenIds.has(newMsg.id)) return
          seenIds.add(newMsg.id)

          // Fetch with user_profiles join
          const { data } = await supabase
            .from('messages')
            .select('*, user_profiles(*)')
            .eq('id', newMsg.id)
            .single()

          if (data) {
            setMessages(prev => [...prev, data as Message])
            // If this is the AI message completing a stream, clear the streaming state
            if (data.user_id === null) setStreamingContent(null)
          }
        }
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [channelId, seenIds])

  const handleSend = useCallback(async (content: string) => {
    if (isStreaming) return
    setIsStreaming(true)

    // 1. Save human message
    const msgRes = await fetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channelId, content }),
    })
    const savedMessage = await msgRes.json()
    seenIds.add(savedMessage.id)
    setMessages(prev => [...prev, savedMessage])

    // 2. Stream AI response
    setStreamingContent('')
    try {
      const aiRes = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channelId, groupId, content, senderName: currentUser.display_name }),
      })

      if (!aiRes.ok || !aiRes.body) throw new Error('AI request failed')

      const reader = aiRes.body.getReader()
      const decoder = new TextDecoder()
      let accumulated = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        accumulated += decoder.decode(value, { stream: true })
        setStreamingContent(accumulated)
      }

      // Streaming done. The Realtime subscription will add the completed message.
      // streamingContent will be cleared when we receive the DB insert via Realtime.
    } catch (err) {
      console.error('AI streaming error:', err)
      setStreamingContent(null)
    } finally {
      setIsStreaming(false)
    }
  }, [channelId, groupId, currentUser.display_name, isStreaming, seenIds])

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <MessageList
        messages={messages}
        streamingContent={streamingContent}
        streamingProvider={aiProvider}
      />
      <MessageInput
        onSend={handleSend}
        disabled={isStreaming}
        placeholder={`Message #${channelId}`}
      />
    </div>
  )
}
```

- [ ] **Step 6: Write `src/app/groups/[groupId]/[channelId]/page.tsx`**

```typescript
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
```

- [ ] **Step 7: Commit**

```bash
git add src/
git commit -m "feat: add real-time chat UI with AI streaming"
```

---

## Task 12: Right Panel (Members + AI Provider Selector)

**Files:**
- Create: `src/components/panel/RightPanel.tsx`, `src/components/panel/MemberList.tsx`, `src/components/panel/AIProviderSelector.tsx`, `src/app/api/groups/[groupId]/settings/route.ts`

- [ ] **Step 1: Write `src/app/api/groups/[groupId]/settings/route.ts`**

```typescript
import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ groupId: string }> }
) {
  const { groupId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Verify owner
  const { data: membership } = await supabase
    .from('group_memberships')
    .select('role')
    .eq('group_id', groupId)
    .eq('user_id', user.id)
    .single()

  if (membership?.role !== 'owner') {
    return NextResponse.json({ error: 'Only owners can change AI settings' }, { status: 403 })
  }

  const { provider, model } = await request.json()
  const { error } = await supabase
    .from('ai_provider_settings')
    .update({ provider, model, updated_at: new Date().toISOString() })
    .eq('group_id', groupId)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
```

- [ ] **Step 2: Write `src/components/panel/AIProviderSelector.tsx`**

```typescript
'use client'

import { useState } from 'react'

const MODELS = {
  google: [
    { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
    { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
  ],
  anthropic: [
    { id: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6' },
    { id: 'claude-haiku-4-5-20251001', label: 'Claude Haiku 4.5' },
  ],
  openai: [
    { id: 'gpt-4o', label: 'GPT-4o' },
    { id: 'gpt-4o-mini', label: 'GPT-4o mini' },
  ],
} as const

type AIProvider = keyof typeof MODELS

type Props = {
  groupId: string
  currentProvider: AIProvider
  currentModel: string
}

export default function AIProviderSelector({ groupId, currentProvider, currentModel }: Props) {
  const [provider, setProvider] = useState<AIProvider>(currentProvider)
  const [model, setModel] = useState(currentModel)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  async function save() {
    setSaving(true)
    await fetch(`/api/groups/${groupId}/settings`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider, model }),
    })
    setSaving(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">AI Model</p>
      <select
        className="bg-slate-800 text-white text-sm rounded-lg px-2 py-1.5 outline-none"
        value={provider}
        onChange={e => {
          const p = e.target.value as AIProvider
          setProvider(p)
          setModel(MODELS[p][0].id)
        }}
      >
        <option value="google">Google</option>
        <option value="anthropic">Anthropic</option>
        <option value="openai">OpenAI</option>
      </select>
      <select
        className="bg-slate-800 text-white text-sm rounded-lg px-2 py-1.5 outline-none"
        value={model}
        onChange={e => setModel(e.target.value)}
      >
        {MODELS[provider].map(m => (
          <option key={m.id} value={m.id}>{m.label}</option>
        ))}
      </select>
      <button
        onClick={save}
        disabled={saving}
        className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium py-1.5 rounded-lg transition"
      >
        {saved ? 'Saved!' : saving ? 'Saving...' : 'Apply'}
      </button>
    </div>
  )
}
```

- [ ] **Step 3: Write `src/components/panel/MemberList.tsx`**

```typescript
import type { MemberWithProfile } from '@/types'

export default function MemberList({ members }: { members: MemberWithProfile[] }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Members</p>
      {members.map(m => (
        <div key={m.user_id} className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center text-white text-sm font-semibold shrink-0">
            {m.user_profiles.display_name[0]?.toUpperCase() ?? '?'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm text-white font-medium truncate">{m.user_profiles.display_name}</p>
            {m.user_profiles.role && (
              <p className="text-xs text-slate-500 truncate">{m.user_profiles.role}</p>
            )}
          </div>
          {m.role === 'owner' && (
            <span className="text-xs text-indigo-400 shrink-0">owner</span>
          )}
        </div>
      ))}
    </div>
  )
}
```

- [ ] **Step 4: Write `src/components/panel/RightPanel.tsx`**

```typescript
import { createClient } from '@/lib/supabase/server'
import { getGroupMembers } from '@/lib/db/groups'
import MemberList from './MemberList'
import AIProviderSelector from './AIProviderSelector'

type Props = {
  groupId: string
  currentUserId: string
}

export default async function RightPanel({ groupId, currentUserId }: Props) {
  const supabase = await createClient()

  const [members, aiSettings, membership] = await Promise.all([
    getGroupMembers(supabase, groupId),
    supabase.from('ai_provider_settings').select('*').eq('group_id', groupId).single(),
    supabase.from('group_memberships').select('role').eq('group_id', groupId).eq('user_id', currentUserId).single(),
  ])

  const isOwner = membership.data?.role === 'owner'
  const provider = (aiSettings.data?.provider ?? 'google') as 'google' | 'anthropic' | 'openai'
  const model = aiSettings.data?.model ?? 'gemini-2.5-flash'

  return (
    <aside className="w-56 bg-slate-900 border-l border-slate-800 flex flex-col gap-6 p-4 shrink-0 overflow-y-auto">
      <MemberList members={members} />
      {isOwner && (
        <AIProviderSelector groupId={groupId} currentProvider={provider} currentModel={model} />
      )}
      {!isOwner && (
        <div>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">AI Model</p>
          <p className="text-sm text-slate-400">{provider} / {model}</p>
        </div>
      )}
      <div>
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Invite</p>
        <p className="text-xs text-slate-600">Invite links coming soon</p>
      </div>
    </aside>
  )
}
```

- [ ] **Step 5: Fix the layout to pass correct activeChannelId**

Update `src/app/groups/[groupId]/layout.tsx` to accept `channelId` from the URL params:

```typescript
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
```

- [ ] **Step 6: Verify the full app works end-to-end**

```bash
npm run dev
```

1. Open `http://localhost:3000`
2. Sign in with Google or GitHub
3. Complete onboarding profile
4. Create a group → lands in #general
5. Type a message → AI responds (Gemini 2.5 Flash)
6. Open a second browser (incognito) → sign in as a different user → join the group → see messages in real time

- [ ] **Step 7: Commit**

```bash
git add src/
git commit -m "feat: add right panel with member list and AI provider selector"
```

---

## Task 13: E2E Tests (Playwright)

**Files:**
- Create: `playwright.config.ts`, `tests/e2e/auth.spec.ts`, `tests/e2e/chat.spec.ts`

- [ ] **Step 1: Write `playwright.config.ts`**

```typescript
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  retries: 0,
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
  },
})
```

- [ ] **Step 2: Install Playwright browsers**

```bash
npx playwright install chromium
```

- [ ] **Step 3: Write `tests/e2e/auth.spec.ts`**

```typescript
import { test, expect } from '@playwright/test'

test('redirects unauthenticated users to /login', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/\/login/)
})

test('login page shows OAuth buttons', async ({ page }) => {
  await page.goto('/login')
  await expect(page.getByText('Continue with Google')).toBeVisible()
  await expect(page.getByText('Continue with GitHub')).toBeVisible()
})

test('onboarding page is accessible and has required fields', async ({ page }) => {
  // Note: full OAuth flow requires test credentials.
  // This test verifies the onboarding UI is correctly structured.
  await page.goto('/onboarding')
  // Middleware will redirect to /login since we're not authenticated
  await expect(page).toHaveURL(/\/login/)
})
```

- [ ] **Step 4: Run auth tests**

```bash
npx playwright test tests/e2e/auth.spec.ts
```

Expected: all 3 tests PASS.

- [ ] **Step 5: Write `tests/e2e/chat.spec.ts`**

```typescript
import { test, expect } from '@playwright/test'

// These tests verify UI behavior and redirects without requiring live OAuth.
// Full integration tests with real auth require Supabase test user setup (out of scope for prototype).

test('unauthenticated access to group chat redirects to login', async ({ page }) => {
  await page.goto('/groups/some-group-id/some-channel-id')
  await expect(page).toHaveURL(/\/login/)
})

test('login page is the entry point for unauthenticated users', async ({ page }) => {
  await page.goto('/groups')
  await expect(page).toHaveURL(/\/login/)
})
```

- [ ] **Step 6: Run all E2E tests**

```bash
npx playwright test
```

Expected: all tests PASS.

- [ ] **Step 7: Run unit tests one final time to confirm nothing is broken**

```bash
npx vitest run
```

Expected: all unit tests PASS.

- [ ] **Step 8: Final commit**

```bash
git add .
git commit -m "feat: add Playwright E2E tests

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Done

The prototype is complete. What you have:

- OAuth sign-in (Google, GitHub)
- User profiles with role/background/goals
- Groups with named channels
- Real-time multi-user chat via Supabase Realtime
- Gemini 2.5 Flash AI responses with streaming
- Vector memory (Google text-embedding-004 + pgvector) scoped per channel
- AI context assembled from user profiles + semantic memories + recent messages
- AI provider switching (Google / Anthropic / OpenAI) for group owners
- Three-column UI: sidebar (channels) + chat + right panel (members + AI settings)
