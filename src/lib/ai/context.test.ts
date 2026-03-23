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
    { id: 'm1', channel_id: 'c1', user_id: '2', content: 'Should we go freemium?', ai_provider: null, created_at: '', role: 'human', user_profiles: { user_id: '2', display_name: 'James', role: null, background: null, goals: null, updated_at: '' } },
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
