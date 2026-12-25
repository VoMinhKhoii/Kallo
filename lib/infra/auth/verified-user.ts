import {
  type AuthError,
  isAuthApiError,
  isAuthSessionMissingError,
} from '@supabase/supabase-js';
import { sql } from 'drizzle-orm';
import {
  ensureSigningKeys,
  signingKeys,
} from '@/lib/infra/auth/signing-keys/signing-keys';
import { accountStartedAt } from '@/lib/infra/supabase/account-start';
import type { createClient } from '@/lib/infra/supabase/server';

type ServerSupabase = Awaited<ReturnType<typeof createClient>>;
type Database = typeof import('@/lib/infra/db/client').db;

/** The signed-in user, read from the same rows the Auth server would read. */
export interface VerifiedUser {
  id: string;
  email: string | null;
  userMetadata: Record<string, unknown>;
  createdAt: string;
  lastSignInAt: string | null;
}

async function verifiedClaims(supabase: ServerSupabase, accessToken?: string) {
  const held = signingKeys();
  if (held) return supabase.auth.getClaims(accessToken, { jwks: held });

  let token = accessToken;
  if (!token) {
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session?.access_token) return { data: null, error };
    token = data.session.access_token;
  }
  const jwks = await ensureSigningKeys();
  return supabase.auth.getClaims(token, jwks ? { jwks } : undefined);
}

interface SessionUserRow extends Record<string, unknown> {
  id: string;
  email: string | null;
  raw_user_meta_data: Record<string, unknown> | null;
  created_at: string | Date;
  email_confirmed_at: string | Date | null;
  last_sign_in_at: string | Date | null;
}

/**
 * Who is making this request, without a round trip to the Auth server.
 *
 * `auth.getUser()` sent every request to Supabase Auth, which shares the
 * free-plan database box and answered in 0.5 s at p95 and 1 s at p99. Instead:
 * the access token's ES256 signature and expiry are checked here against the
 * cached signing keys (`getClaims`), then one indexed query confirms what the
 * Auth server used to: the token's session still exists and its user is not
 * banned or deleted. A signed-out or revoked session still stops working at
 * once, as it did with `getUser()`.
 *
 * Pass `accessToken` for a Bearer request (the mobile app): that client has no
 * stored session to read the token from. Without it the cookie session is
 * used, and refreshed when it is about to expire, as `getUser()` did.
 *
 * Returns null when the visitor is positively signed out. Throws when the
 * answer is unknown (the database or the signing-key fetch failed), so an
 * outage is never mistaken for a sign-out.
 */
export async function verifyUser(
  supabase: ServerSupabase,
  database: Database,
  accessToken?: string
): Promise<VerifiedUser | null> {
  let result: Awaited<ReturnType<typeof supabase.auth.getClaims>>;
  try {
    result = await verifiedClaims(supabase, accessToken);
  } catch {
    // auth-js throws a plain error (SyntaxError, TypeError) on token content it
    // cannot decode, e.g. `eA.eA.eA` or a header whose `alg` is not a string,
    // whether the token came in a header or a cookie. Rather than list every
    // such shape, ask the Auth server, as `getUser()` always did: it rejects a
    // bad token, and an outage still throws.
    return verifyWithAuthServer(supabase, accessToken);
  }
  const { data, error } = result;
  if (error) {
    if (isSessionGone(error)) return null;
    throw error;
  }
  const claims = data?.claims;
  if (!claims?.sub || typeof claims.session_id !== 'string') return null;

  const row = await liveSessionUser(database, claims.session_id, claims.sub);
  if (!row) {
    // The session was revoked or its user removed. Drop the stored session
    // (the cookies, on web), as `getUser()` did when the Auth server answered
    // "session not found"; a Bearer client stores none, so this is a no-op.
    await supabase.auth.signOut({ scope: 'local' });
    return null;
  }

  return {
    id: row.id,
    email: row.email,
    userMetadata: row.raw_user_meta_data ?? {},
    createdAt: new Date(accountStartedAt(row)).toISOString(),
    lastSignInAt: row.last_sign_in_at
      ? new Date(row.last_sign_in_at).toISOString()
      : null,
  };
}

/**
 * In-flight session lookups, shared by every request checking the same session
 * at the same moment. The phone app opens with about seven calls at once; each
 * used to send this same query, and under that burst the small database box
 * answered it in 50-90 ms instead of 6 (Sentry, 2026-11-18). Now one query
 * answers all of them. Nothing outlives the answer: the entry is dropped when
 * the query settles, so the next request asks again and a revoked session
 * still stops working at once. Kept on globalThis because concurrent requests
 * to different routes may run in different bundled copies of this module.
 */
type SessionLookups = WeakMap<
  object,
  Map<string, Promise<SessionUserRow | undefined>>
>;
const LOOKUPS_KEY = Symbol.for('kallo.auth.sessionLookups');
function sessionLookups(): SessionLookups {
  const store = globalThis as typeof globalThis & {
    [LOOKUPS_KEY]?: SessionLookups;
  };
  store[LOOKUPS_KEY] ??= new WeakMap();
  return store[LOOKUPS_KEY];
}

function liveSessionUser(
  database: Database,
  sessionId: string,
  userId: string
): Promise<SessionUserRow | undefined> {
  // Keyed by the process-wide postgres client, not the `db` object: each
  // bundled copy of db/client.ts exports its own `db` proxy over the one
  // shared client. Test doubles have no `$client` and key by themselves.
  const identity =
    (database as unknown as { $client?: object }).$client ?? database;
  const byDatabase = sessionLookups();
  let pending = byDatabase.get(identity);
  if (!pending) {
    pending = new Map();
    byDatabase.set(identity, pending);
  }
  const key = `${sessionId}:${userId}`;
  const running = pending.get(key);
  if (running) return running;

  const lookup = database
    .execute<SessionUserRow>(
      sql`
      SELECT u.id, u.email, u.raw_user_meta_data, u.created_at,
        u.email_confirmed_at, u.last_sign_in_at
      FROM auth.sessions s
      JOIN auth.users u ON u.id = s.user_id
      WHERE s.id = ${sessionId}::uuid
        AND s.user_id = ${userId}::uuid
        AND (s.not_after IS NULL OR s.not_after > now())
        AND (u.banned_until IS NULL OR u.banned_until <= now())
        AND u.deleted_at IS NULL
      LIMIT 1
    `
    )
    .then((rows) => rows[0])
    .finally(() => {
      pending.delete(key);
    });
  pending.set(key, lookup);
  return lookup;
}

/** The old path, kept for tokens auth-js cannot decode locally (rare). */
async function verifyWithAuthServer(
  supabase: ServerSupabase,
  accessToken: string | undefined
): Promise<VerifiedUser | null> {
  const { data, error } = await supabase.auth.getUser(accessToken);
  if (error || !data.user) {
    if (error && !isSessionGone(error)) throw error;
    // Drop a cookie session holding the bad token, so the next request does
    // not trip on it again; a Bearer client stores none.
    await supabase.auth.signOut({ scope: 'local' });
    return null;
  }
  const user = data.user;
  return {
    id: user.id,
    email: user.email ?? null,
    userMetadata: user.user_metadata ?? {},
    createdAt: new Date(accountStartedAt(user)).toISOString(),
    lastSignInAt: user.last_sign_in_at
      ? new Date(user.last_sign_in_at).toISOString()
      : null,
  };
}

/**
 * The auth-js error codes that mean this visitor's session is gone: the token
 * was rejected, or the session or user behind it no longer exists. A reused
 * refresh token is on the list because GoTrue revokes the session for it.
 */
const SESSION_GONE_CODES = new Set<string>([
  'bad_jwt',
  'session_not_found',
  'session_expired',
  'refresh_token_not_found',
  'refresh_token_already_used',
  'user_not_found',
  'user_banned',
]);

/**
 * True only when Supabase positively says there is no session: no session at
 * all, a token that fails verification, or a session it rejected. Anything
 * else — a network failure, a 5xx, a 429, a bad API key — is an outage.
 */
export function isSessionGone(error: AuthError) {
  // A token that fails the local signature or expiry check (auth-js
  // AuthInvalidJwtError, not an API error).
  if (isAuthSessionMissingError(error) || error.code === 'invalid_jwt') {
    return true;
  }
  return isAuthApiError(error) && SESSION_GONE_CODES.has(error.code ?? '');
}
