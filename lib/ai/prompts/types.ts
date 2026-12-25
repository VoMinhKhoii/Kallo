import type { UserContext } from '@/lib/ai/types/user-context';

/**
 * Spec §3.1 — the only `UserContext` slice that prompt builders are allowed
 * to read. Goal, aggression, and any future preference targets are
 * deliberately excluded so TypeScript prevents preference leakage at compile
 * time. See Principle A in the design spec:
 * docs/superpowers/specs/2026-04-27-ai-pipeline-prompt-context-engineering-design.md
 */
export type PromptPersonalizationContext = Pick<
  UserContext,
  | 'countryOfOrigin'
  | 'countryOfResidence'
  | 'cookingHabits'
  | 'inputLanguage'
  | 'outputLanguage'
>;

export const SAMPLE_PROMPT_CTX: PromptPersonalizationContext = {
  countryOfOrigin: null,
  countryOfResidence: null,
  cookingHabits: {
    oilUsage: 'normal',
    defaultRicePortion: 'medium',
    defaultProteinPortion: 'medium',
    brothConsumption: 'some',
  },
};

export function samplePromptContext(
  outputLanguage?: UserContext['outputLanguage']
): PromptPersonalizationContext {
  return { ...SAMPLE_PROMPT_CTX, outputLanguage };
}
