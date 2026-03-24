# Chorus Chat

Collaborative AI chat for teams. Create groups, invite members, and chat with a shared AI assistant that builds memory over time.

## Features

- **Multi-provider AI** — Choose between Google Gemini, Anthropic Claude, or OpenAI GPT models per group
- **Semantic memory** — Every message is embedded and stored; the AI retrieves relevant past context to inform its responses
- **Groups & channels** — Organize conversations into groups with multiple channels, similar to Slack or Discord
- **User profiles** — Display name, role, background, and goals are included in AI context so it can personalize responses
- **OAuth authentication** — Sign in with Google or GitHub via Supabase Auth
- **Real-time updates** — Messages appear instantly for all participants via Supabase Realtime
- **Streaming responses** — AI replies are streamed token-by-token

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | [Next.js 16](https://nextjs.org) (App Router) |
| UI | React 19, [Tailwind CSS 4](https://tailwindcss.com) |
| Database & Auth | [Supabase](https://supabase.com) (Postgres, RLS, Auth, Realtime) |
| AI | [Vercel AI SDK 6](https://sdk.vercel.ai) with `@ai-sdk/google`, `@ai-sdk/anthropic`, `@ai-sdk/openai` |
| Embeddings | Google `text-embedding-004` (768-dim) via [pgvector](https://github.com/pgvector/pgvector) |
| Testing | [Vitest](https://vitest.dev) (unit), [Playwright](https://playwright.dev) (e2e) |

## Getting Started

### Prerequisites

- Node.js 20+
- [Supabase CLI](https://supabase.com/docs/guides/cli) (`npm i -g supabase` or installed as a dev dependency)
- Docker (required by Supabase local development)
- At least one AI provider API key (Google, Anthropic, or OpenAI)

### Setup

1. **Install dependencies:**

```bash
npm install
```

2. **Configure environment variables:**

```bash
cp .env.example .env.local
```

Fill in your `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<from supabase start output>
SUPABASE_SERVICE_ROLE_KEY=<from supabase start output>
GOOGLE_GENERATIVE_AI_API_KEY=<your key>
ANTHROPIC_API_KEY=<your key>
OPENAI_API_KEY=<your key>
```

3. **Start Supabase locally:**

```bash
npx supabase start
```

This runs Postgres, Auth, Realtime, and Studio. Copy the `anon key` and `service_role key` from the output into `.env.local`.

4. **Run the dev server:**

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Project Structure

```
src/
├── app/
│   ├── api/
│   │   ├── ai/              # POST — streamed AI responses
│   │   ├── messages/         # POST — insert human messages + embed
│   │   ├── groups/           # POST — create group
│   │   │   └── [groupId]/
│   │   │       ├── channels/ # POST — create channel
│   │   │       └── settings/ # PATCH — update AI provider/model
│   ├── auth/callback/        # OAuth code exchange
│   ├── login/                # OAuth sign-in page
│   ├── onboarding/           # Profile setup for new users
│   └── groups/
│       └── [groupId]/
│           └── [channelId]/  # Main chat view
├── components/
│   ├── chat/                 # ChatView, MessageList, Message, MessageInput
│   ├── panel/                # RightPanel, MemberList, AIProviderSelector
│   └── sidebar/              # Sidebar, ChannelList, UserInfo
├── lib/
│   ├── ai/                   # Provider config, context builder, memory retrieval, embeddings
│   ├── db/                   # Typed query helpers (groups, channels, messages, profiles, memories)
│   └── supabase/             # Client (browser), server, and service-role client factories
├── types/                    # Shared TypeScript interfaces
└── proxy.ts                  # Session refresh and auth gate
supabase/
├── config.toml               # Local dev configuration
└── migrations/               # Schema, RLS policies, and functions
tests/
└── e2e/                      # Playwright specs (auth, chat)
```

## Database Schema

Managed via Supabase migrations in `supabase/migrations/`:

- **user_profiles** — display name, role, background, goals
- **groups** — workspaces created by users
- **group_memberships** — user-group association with `owner` or `member` role
- **channels** — named conversations within a group
- **messages** — chat messages with `human` or `assistant` role
- **memories** — embedded message content (768-dim vectors) for semantic retrieval
- **ai_provider_settings** — per-group AI provider and model selection

A `match_memories` Postgres function performs cosine similarity search over the `memories` table for a given channel.

## How the AI Works

1. A user sends a message, which is saved and asynchronously embedded
2. Before generating a response, the system retrieves semantically similar memories from the channel
3. A system prompt is built containing: group/channel context, member profiles, relevant memories, and recent messages
4. The selected AI model streams a response, which is saved and also embedded as a memory

This gives the AI a growing understanding of the conversation and its participants over time.

## Scripts

```bash
npm run dev       # Start Next.js dev server
npm run build     # Production build
npm run start     # Start production server
npm run lint      # Run ESLint
npx vitest        # Run unit tests
npx playwright test  # Run e2e tests
```

## License

Private.
