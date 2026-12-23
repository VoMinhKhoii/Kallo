import { COUNTRIES } from '@/lib/domain/onboarding/data/countries';

const KNOWN_COUNTRIES = new Set<string>(COUNTRIES.map(({ value }) => value));

export function sanitizePromptContextValue(value: string): string {
  return value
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

export function buildCountryLine(
  label: string,
  country: string | null | undefined
): string | null {
  return country && KNOWN_COUNTRIES.has(country)
    ? buildPromptContextLine(label, country)
    : null;
}
