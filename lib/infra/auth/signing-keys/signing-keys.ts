import type { JWK } from '@supabase/supabase-js';

interface SigningKeys {
  keys: JWK[];
}

/** Background refresh after this long, so a rotation is picked up quickly. */
export const REFRESH_AFTER_MS = 10 * 60 * 1000;
export const RETRY_AFTER_FAILURE_MS = 30 * 1000;
/** A key fetch slower than this is abandoned. */
export const FETCH_TIMEOUT_MS = 6000;

type LoadResult = 'ready' | 'timeout' | 'failed';

interface KeyState {
  held?: { value: SigningKeys; loadedAt: number };
  loading?: Promise<LoadResult>;
  failedAt?: number;
}

/**
 * One state per process, not per module copy. Next bundles `instrumentation.ts`
 * apart from the route handlers, so each gets its own copy of this module: kept
 * in module variables, the boot preload filled a copy no route ever read, and
 * the first request after a deploy still fetched the keys (seen in Sentry on
 * revision 00368).
 */
const STATE_KEY = Symbol.for('kallo.auth.signingKeys');
function keyState(): KeyState {
  const store = globalThis as typeof globalThis & { [STATE_KEY]?: KeyState };
  store[STATE_KEY] ??= {};
  return store[STATE_KEY];
}

async function fetchKeys(): Promise<SigningKeys> {
  const url = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/.well-known/jwks.json`;
  const response = await fetch(url, {
    headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '' },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`JWKS fetch failed: ${response.status}`);
  const body = (await response.json()) as Partial<SigningKeys>;
  if (!Array.isArray(body.keys) || body.keys.length === 0) {
    throw new Error('JWKS fetch returned no keys');
  }
  return { keys: body.keys };
}

function startLoad(now: number): Promise<LoadResult> {
  const state = keyState();
  if (state.loading) return state.loading;
  if (
    state.held &&
    state.failedAt !== undefined &&
    now - state.failedAt < RETRY_AFTER_FAILURE_MS
  ) {
    return Promise.resolve('ready');
  }
  state.loading = fetchKeys()
    .then((value): LoadResult => {
      state.held = { value, loadedAt: now };
      state.failedAt = undefined;
      return 'ready';
    })
    .catch((error: unknown): LoadResult => {
      // Keep whatever is held: a failed refresh never drops good keys.
      state.failedAt = now;
      console.warn('[auth] signing key fetch failed', error);
      return error instanceof Error && error.name === 'TimeoutError'
        ? 'timeout'
        : 'failed';
    })
    .finally(() => {
      state.loading = undefined;
    });
  return state.loading;
}

export function signingKeys(now: number = Date.now()): SigningKeys | undefined {
  const { held } = keyState();
  if (held && now - held.loadedAt > REFRESH_AFTER_MS) void startLoad(now);
  return held?.value;
}

export async function ensureSigningKeys(): Promise<SigningKeys | undefined> {
  const state = keyState();
  if (!state.held) await startLoad(Date.now());
  return state.held?.value;
}

/** Loads the keys at server boot, without holding up the start. */
export async function preloadSigningKeys(
  now: number = Date.now()
): Promise<void> {
  const result = await startLoad(now);
  if (result !== 'timeout' || keyState().held) return;
  if (await ensureSigningKeys()) {
    console.info('[auth] signing keys recovered after boot timeout');
  }
}

/** Test seam: forget everything. */
export function resetSigningKeysForTests(): void {
  const state = keyState();
  state.held = undefined;
  state.loading = undefined;
  state.failedAt = undefined;
}
