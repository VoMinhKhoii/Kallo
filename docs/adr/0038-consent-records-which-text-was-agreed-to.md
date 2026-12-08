# 0038. A consent records which text was agreed to, and only the clients act on it

Status: Accepted (2026-12-08)
Code: `lib/domain/privacy/consent-version.ts` (`AI_CONSENT_VERSION`, `aiConsentStatus`), `lib/domain/privacy/ai-consent.ts` (`hasAiConsent`), `lib/actions/privacy/ai-consent.ts` (`setAiProcessingConsent`), `components/privacy/ai-consent-provider.tsx` (`AiConsentProvider`), `apps/mobile-flutter/lib/features/privacy/data/ai_consent_providers.dart` (`kAiConsentVersion`, `aiConsentIsCurrent`)

## Context

Until December 2026 the consent dialog named only Google, while meal analysis had run on Claude since October 2026. The dialog now names Anthropic as well, and everyone who agreed to the old text has to be asked again.

iPhone builds already in the App Store carry the old text and send `PUT /api/v1/profile/ai-consent` with only `consented`. They cannot be changed, they must keep working, and a yes given in one of them is a yes to the old text, whatever its date.

## Decision

`user_profiles.ai_processing_consent_version` stores which text was agreed to. The client sends the version, because only the client knows which text it showed. NULL beside a consent date means the first text.

`setAiProcessingConsent` writes the version it was given. A yes without one leaves the stored version alone, so an old build cannot raise it, and does not undo a newer consent that was never withdrawn. A withdrawal clears both columns.

The server gate (`hasAiConsent`) still reads the date only. `aiConsentStatus` on web and `aiConsentIsCurrent` on Flutter compare the version, and the clients ask before the next AI request when it is too old.

The Settings switch shows whether any consent is on record (`consented`, `aiConsentOnRecordProvider`), so someone with an older consent sees it on and can withdraw it.

To change the text again in a way people must agree to, raise `AI_CONSENT_VERSION` and `kAiConsentVersion` together and deploy the server first: it refuses a version it does not know.

## Consequences

If `hasAiConsent` checked the version, every older iPhone build would get 403 `ai_consent_required`, show its old dialog, save a yes without a version and be refused again, with no way out.

If the server filled in the current version itself, or compared dates with a cutoff, a yes in an old build would count as agreement to text that person never saw.

Until they update, people on older iPhone builds keep seeing the old text.

Two limits come with leaving the check to the clients. Ingredient search asks nothing: under an older consent it keeps sending the search text to Google, which that text already named. And a client that is open while the same person withdraws and agrees again in an older iPhone build does not notice until it next loads the profile.
