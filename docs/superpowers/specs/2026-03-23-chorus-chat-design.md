# Chorus Chat — Design Spec

## Overview

A real-time, multi-user chat application where small groups of people share a persistent AI context. Multiple users can talk to an AI model together in named channels, and the model understands who each person is (via profiles) and what has been discussed before (via semantic vector memory).

**Primary use case:** Two or more co-founders or collaborators working on a shared idea, wanting a single AI that knows their history and each of them as individuals.

---

## Architecture

**Stack:** Next.js (App Router) + Supabase + Vercel AI SDK, fully TypeScript.

Three layers:

1. **Frontend** — Next.js App Router with React Server and Client Components. Handles the chat UI, group/channel management, user profiles, and AI provider switching.
2. **Backend** — Next.js API routes backed by Supabase. Supabase provides OAuth auth, PostgreSQL + pgvector for data and vector memory, and Realtime for WebSocket-based message broadcasting.
3. **AI Layer** — Vercel AI SDK with `@ai-sdk/google` (primary), `@ai-sdk/anthropic`, and `@ai-sdk/openai`. Embeddings via Google's `text-embedding-004` model.

**Default AI model:** `gemini-2.5-flash`. Users with owner role can switch the group's model to Claude or GPT-4o.

---

## Data Model

All tables live in Supabase (PostgreSQL). Row-level security (RLS) enforced via Supabase policies.

### `users`
Managed by Supabase Auth. Extended with a `user_profiles` table.

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | Supabase Auth user ID |
| email | text | |
| provider | text | `google` or `github` |
| avatar_url | text | |
| created_at | timestamptz | |

### `user_profiles`
User-editable context injected into every AI prompt.

| Column | Type | Notes |
|---|---|---|
| user_id | uuid PK FK → users | |
| display_name | text | |
| role | text | e.g. "Co-founder, marketing" |
| background | text | Free-text bio |
| goals | text | What they're working toward |
| updated_at | timestamptz | |

### `groups`
A shared workspace for a set of collaborators.

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| name | text | |
| description | text | |
| created_by | uuid FK → users | |
| created_at | timestamptz | |

### `group_memberships`
Many-to-many between users and groups.

| Column | Type | Notes |
|---|---|---|
| group_id | uuid FK → groups | |
| user_id | uuid FK → users | |
| role | text | `owner` or `member` |
| joined_at | timestamptz | |

### `channels`
Named topic spaces within a group.

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| group_id | uuid FK → groups | |
| name | text | e.g. "marketing", "finances" |
| description | text | |
| created_at | timestamptz | |

### `messages`
All human and AI messages in a channel.

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| channel_id | uuid FK → channels | |
| user_id | uuid FK → users | null if AI message |
| content | text | |
| ai_provider | text | null if human message |
| created_at | timestamptz | |

### `memories`
Vector embeddings of message chunks, scoped per channel.

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| channel_id | uuid FK → channels | |
| user_id | uuid FK → users | whose message (null if AI) |
| content | text | the chunk text |
| embedding | vector(768) | Google text-embedding-004 output |
| created_at | timestamptz | |

### `ai_provider_settings`
Per-group AI model configuration.

| Column | Type | Notes |
|---|---|---|
| group_id | uuid PK FK → groups | |
| provider | text | `google`, `anthropic`, `openai` |
| model | text | e.g. `gemini-2.5-flash` |
| updated_at | timestamptz | |

---

## AI Context Assembly

Every time the AI is invoked, a system prompt is assembled from four components:

1. **Group + channel context** — the group name, channel name and description.
2. **User profiles** — all members of the group have their `display_name`, `role`, `background`, and `goals` injected so the model always knows who's in the room.
3. **Semantic memories** — the incoming user message is embedded, and the top-K most semantically similar chunks are retrieved from the channel's `memories` table. Each chunk is tagged with who said it and when. K=10, hardcoded for now.
4. **Recent messages** — the last 20 messages from the channel are included verbatim, each tagged with the sender's display name. Hardcoded for now.

The new user message is appended last, tagged with the sender's name: `[Sarah]: What should we price the product at?`

After the AI responds:
- The response is saved as a `message` row (`user_id = null`, `ai_provider` set).
- The response text is embedded and stored as a new `memories` row.
- Human messages are also embedded and stored in `memories` immediately on save.

---

## Real-Time Flow

1. User sends a message → POST to `/api/messages` → saved to `messages` table.
2. Supabase Realtime broadcasts the insert to all channel subscribers — all group members see the message immediately.
3. The API route kicks off the AI request (streaming via AI SDK `streamText`).
4. The AI response streams token-by-token back to the requesting client only, which renders it progressively. Other group members do not receive the token stream.
5. Once streaming completes, the full response is saved to `messages` and embedded into `memories`.
6. Supabase Realtime broadcasts the completed AI message to all other group members, who see it appear in full once done.

---

## UI Layout

Three-column layout:

- **Left sidebar (dark):** Group name, list of channels, "+ add channel" button, online members list at bottom, current user avatar + name.
- **Center (main):** Channel header, scrollable message history (human messages and AI responses with distinct styling), message input at bottom.
- **Right panel:** Group members with role/background summaries, AI model selector (owner only), invite link. Invite links are not in scope for the prototype — the right panel shows a placeholder instead.

AI messages are visually distinct: indigo left border, provider label (e.g. "AI · Gemini"), different background.

---

## Auth

OAuth via Supabase Auth. Supported providers: Google, GitHub. No email/password.

On first sign-in, the user is prompted to complete their profile (display name, role, background, goals) before entering any group. Profile can be edited at any time from the sidebar.

---

## Key Packages

| Package | Purpose |
|---|---|
| `@supabase/supabase-js` | DB, auth, realtime client |
| `@supabase/ssr` | Server-side Supabase client for Next.js |
| `ai` | Vercel AI SDK core |
| `@ai-sdk/google` | Gemini provider + embeddings |
| `@ai-sdk/anthropic` | Claude provider |
| `@ai-sdk/openai` | GPT-4o provider |

---

## Error Handling

- **Auth errors** → redirect to `/login`
- **AI provider errors** → surface the provider name in the UI with a retry option; allow switching to a different provider
- **Realtime disconnects** → Supabase client auto-reconnects; optimistic UI shows "reconnecting..." indicator
- **Embedding failures** → message is saved normally; memory insertion failure is logged but does not block the response

---

## Testing

- **Unit tests** (Vitest) for AI context assembly: profile injection, memory retrieval ranking, system prompt construction. These are pure functions and easy to test in isolation.
- **Integration tests** (Vitest + local Supabase) for database queries: message insert, memory upsert, vector search results.
- **E2E tests** (Playwright) for: OAuth login flow, creating a group and channel, sending a message and receiving an AI response.
