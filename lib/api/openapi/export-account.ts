import {
  dateTime,
  list,
  nullable,
  object,
  uuid,
} from '@/lib/api/openapi/column-schemas';
import type { JsonSchema } from '@/lib/api/openapi/components';
import { AUTH_CLAIM_KEYS } from '@/lib/domain/account-export/build-export';

const authClaims: JsonSchema = {
  type: 'object',
  additionalProperties: false,
  properties: Object.fromEntries(
    AUTH_CLAIM_KEYS.map((key) => [key, { type: ['string', 'boolean'] }])
  ),
  description:
    'Profile claims from Supabase Auth (sign-up form, Google, Apple), limited to an allowlist. Tokens and app_metadata are never included.',
};

export const exportAccount = object({
  id: uuid,
  email: nullable({ type: 'string' }),
  createdAt: nullable(dateTime),
  lastSignInAt: nullable(dateTime),
  signInProviders: list({ type: 'string' }),
  profileClaims: authClaims,
  identities: list(
    object({
      provider: nullable({ type: 'string' }),
      identityId: nullable(uuid),
      providerUserId: nullable({ type: 'string' }),
      createdAt: nullable(dateTime),
      lastSignInAt: nullable(dateTime),
      updatedAt: nullable(dateTime),
      claims: authClaims,
    }),
    'Linked sign-in identities (email, Google, Apple).'
  ),
});
