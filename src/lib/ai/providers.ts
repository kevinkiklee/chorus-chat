import { google } from '@ai-sdk/google'
import { anthropic } from '@ai-sdk/anthropic'
import { openai } from '@ai-sdk/openai'
import type { LanguageModel } from 'ai'

export type AIProvider = 'google' | 'anthropic' | 'openai'

export const DEFAULT_PROVIDER: AIProvider = 'google'
export const DEFAULT_MODEL = 'gemini-2.5-flash'

export function getModel(provider: AIProvider, model: string): LanguageModel {
  switch (provider) {
    case 'anthropic': return anthropic(model) as LanguageModel
    case 'openai': return openai(model) as LanguageModel
    case 'google':
    default:
      return google(model) as LanguageModel
  }
}
