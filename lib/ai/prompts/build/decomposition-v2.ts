import { resolvePromptLocale } from '@/lib/ai/prompts/locale';
import { buildCountryLine } from '@/lib/ai/prompts/sanitize';
import {
  decompositionV2PromptText,
  USER_INPUT_CLOSE,
  USER_INPUT_OPEN,
} from '@/lib/ai/prompts/text/decomposition-v2';
import type { PromptPersonalizationContext } from '@/lib/ai/prompts/types';
import { stripInvisible } from '@/lib/core/text/strip-invisible';

/**
 * V2 Call 1 — pure decomposition.
 *
 * Subtractive vs v1: this prompt does NOT ask for `grams`, `weightBasis`, or
 * `expectedState` per ingredient. Weight estimation moves to Call 2, where
 * the LLM sees the matched DB row's state and can scope the number
 * correctly without the convertCookedToRaw fudge.
 *
 * Additive vs v1: `stateHint` (closed enum) preserves the user's signal about
 * whether they weighed raw or cooked, but as an informational hint — not a
 * forcing function.
 *
 * Prompt-cache layout: static instructions + `<user_context>` come FIRST so
 * Vertex's implicit context cache (≥2048 token threshold) can hit on the
 * prefix; per-request data is just the user's meal text which the caller
 * appends as the user-role message.
 */

/**
 * Wrap raw user meal text in the named data delimiter. Angle brackets are
 * escaped, so no spelling of the closing tag typed inside the text can end the
 * data span, and characters a person cannot see are dropped, so an instruction
 * cannot hide in them.
 */
export function wrapUserMealTextAsData(rawInput: string): string {
  const inert = stripInvisible(rawInput)
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return `${USER_INPUT_OPEN}\n${inert}\n${USER_INPUT_CLOSE}`;
}

function buildCountryContextLines(
  userContext: PromptPersonalizationContext
): string[] {
  return [
    buildCountryLine('country_of_origin', userContext.countryOfOrigin),
    buildCountryLine('country_of_residence', userContext.countryOfResidence),
  ].filter((line): line is string => line !== null);
}

export function buildDecompositionV2Prompt(
  userContext: PromptPersonalizationContext
): string {
  return decompositionV2PromptText(
    buildCountryContextLines(userContext),
    resolvePromptLocale(userContext),
    userContext.outputLanguage
  );
}
