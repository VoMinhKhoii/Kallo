import type { PromptPersonalizationContext } from '@/lib/ai/prompts/types';
import { stripInvisible } from '@/lib/core/text/strip-invisible';
import { COUNTRIES } from '@/lib/domain/onboarding/data/countries';

const KNOWN_COUNTRIES = new Set<string>(COUNTRIES.map(({ value }) => value));

export function sanitizePromptContextValue(value: string): string {
  return stripInvisible(value)
    .replace(/[<>&"'`\r\n]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildPromptContextLine(
  label: string,
  value: string | null | undefined
): string | null {
  if (!value) {
    return null;
  }

  const safeValue = sanitizePromptContextValue(value);
  return safeValue ? `  ${label}: ${safeValue}` : null;
}

function buildCountryLine(
  label: string,
  country: string | null | undefined
): string | null {
  return country && KNOWN_COUNTRIES.has(country)
    ? buildPromptContextLine(label, country)
    : null;
}

export function buildCountryLines(
  userContext: PromptPersonalizationContext
): string[] {
  return [
    buildCountryLine('country_of_origin', userContext.countryOfOrigin),
    buildCountryLine('country_of_residence', userContext.countryOfResidence),
  ].filter((line) => line !== null);
}
