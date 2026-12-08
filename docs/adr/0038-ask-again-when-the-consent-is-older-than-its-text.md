# 0038. The apps ask again when the consent is older than its text

Status: Accepted (2026-12-09)
Code: `lib/domain/privacy/consent-status.ts` (`AI_CONSENT_TEXT_DATE`, `aiConsentStatus`), `lib/domain/privacy/ai-consent.ts` (`hasAiConsent`), `components/privacy/ai-consent-provider.tsx` (`AiConsentProvider`), `apps/mobile-flutter/lib/features/privacy/data/ai_consent_providers.dart` (`kAiConsentTextDate`, `aiConsentIsCurrent`)

## Context

Until December 2026 the consent dialog named only Google, while meal analysis had run on Claude since October 2026. The dialog now names Anthropic as well, and everyone who agreed to the old text is asked once more.

The profile already stores when someone agreed (`user_profiles.ai_processing_consented_at`). The first draft added a column for the version of the text. The owner asked why it was needed, and the date is enough.

## Decision

Each app holds the date its current text came in and asks again when the stored consent is older. Agreeing stores the current time, so nobody is asked twice.

The server gate (`hasAiConsent`) accepts any consent date. The Settings switch shows an older consent as on, so it can be withdrawn.

The dialog says what is shared and names the two AIs, because App Review asks the app itself to "specify who the data is sent to". It names Claude and Google Gemini, which people know better than the companies, and says what is never shared. "Never your name or email" holds because prompts are built from `PromptPersonalizationContext` (`lib/ai/prompts/types.ts`), which has neither; keep it that way. Everything else is in the privacy policy it links to.

To ask everyone again after another change of text, move both dates. Set each one to about when that text goes live, and never later: while the date is in the future, people are asked on every visit. The iPhone date can be later than the web one, so move `kAiConsentTextDate` to the day the build with the new text is cut.

## Consequences

If `hasAiConsent` compared dates too, an older iPhone build would be refused and show its old dialog, and that yes would then count for the new text.

Someone who first agrees in an older app after the date has agreed to the old text and is not asked again. That is a small group, and it is the price of not storing a version.

Ingredient search never opens the dialog. Under an older consent it keeps sending the search text to Google, which the old text already named.
