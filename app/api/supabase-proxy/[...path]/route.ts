import { type NextRequest, NextResponse } from 'next/server';
import {
  AUTH_PATH_PREFIX,
  canonicalAuthPath,
} from '@/app/api/supabase-proxy/_lib/canonical-auth-path';
import { payloadTooLargeResponse } from '@/app/api/supabase-proxy/_lib/gotrue-error';
import { guardAuthRequest } from '@/app/api/supabase-proxy/_lib/guard-auth-request';
import { withAccountStart } from '@/app/api/supabase-proxy/_lib/session-reply';
import { rewriteUpstreamLocation } from '@/app/api/supabase-proxy/_lib/upstream-location';
import { PayloadTooLargeError } from '@/lib/core/errors/app-error';
import { readBoundedBody } from '@/lib/infra/http/bounded-body';
import { sharedRefreshFetch } from '@/lib/infra/supabase/shared-refresh';

/**
 * Reverse proxy for Supabase Auth (`auth/v1/*` only).
 *
 * Some Vietnamese ISPs and carriers blackhole TCP to the supabase.co
 * Cloudflare edge, which killed login and token refresh for the mobile app
 * (and fresh web logins) on those networks — while this Cloud Run host stayed
 * reachable. The Flutter app and the web browser client point their
 * SUPABASE_URL at `<this host>/api/supabase-proxy` so auth rides the app's
 * own origin; Cloud Run's egress to Supabase is unaffected.
 *
 * Scope is auth-only by design: neither client uses PostgREST, Realtime, or
 * Storage directly, so everything but `auth/v1/*` is rejected.
 *
 * Because every proxied user shares this service's egress IP, Supabase's own
 * per-IP auth limits see one bucket for all of them — they cannot tell our
 * users apart, and we cannot make them (see `_lib/enforce-limits.ts`). So the
 * fairness and abuse controls live HERE: the body is capped before it is
 * buffered, the request is classified by what it actually does, and the
 * matching global / per-IP / per-target budgets are consumed before anything
 * is forwarded. Refusals are spoken in GoTrue's error dialect so supabase-js
 * and supabase-flutter show their existing rate-limited copy.
 */

const UPSTREAM_TIMEOUT_MS = 15_000;

/**
 * Body cap. GoTrue's own payloads are a few hundred bytes; 64 KB leaves room
 * for a long SAML assertion or a fat JWT without letting an unauthenticated
 * caller decide how much memory this process allocates.
 */
const MAX_BODY_BYTES = 64 * 1024;

/** Request headers forwarded upstream; everything else (cookies…) is dropped. */
const REQUEST_HEADERS = [
  'apikey',
  'authorization',
  'content-type',
  'x-client-info',
  'x-supabase-api-version',
];

/**
 * Response headers forwarded back. Notably NOT content-encoding /
 * content-length / transfer-encoding: fetch has already decompressed the
 * body, so the originals would be wrong — Next re-derives them.
 */
const RESPONSE_HEADERS = [
  'content-type',
  'location',
  'x-supabase-api-version',
  'www-authenticate',
  'retry-after',
];

const BODYLESS_METHODS = new Set(['GET', 'HEAD', 'DELETE', 'OPTIONS']);

const SESSION_PATHS = new Set(['token', 'verify']);

/** One generic refusal for every path outside the forwarded surface. */
function notFound(): Response {
  return NextResponse.json({ error: 'Not found' }, { status: 404 });
}

async function proxy(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
): Promise<Response> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) {
    console.error('[supabase-proxy] NEXT_PUBLIC_SUPABASE_URL is not set');
    return NextResponse.json({ error: 'proxy_misconfigured' }, { status: 500 });
  }

  const base = supabaseUrl.endsWith('/') ? supabaseUrl : `${supabaseUrl}/`;

  // Layer 1 — canonicalize once, then validate exact segments (KALLO-11).
  // The segments are checked as Next decoded them and the upstream path is
  // REBUILT from the validated tokens, so a double-encoded `%252F` (seen here
  // as `%2F`, which Supabase's gateway would decode into a separator) never
  // reaches the network. See `_lib/canonical-auth-path.ts`.
  const canonicalPath = canonicalAuthPath((await params).path);
  if (!canonicalPath) return notFound();

  let upstreamUrl: URL;
  try {
    upstreamUrl = new URL(`${canonicalPath}${req.nextUrl.search}`, base);
  } catch {
    return notFound();
  }

  // Layer 2 — validate the RESOLVED URL too. Layer 1 already rules out `..`
  // and protocol-relative (`//evil.example`) escapes, but `new URL()` is where
  // those would take effect, so asserting origin + pathname after resolution
  // keeps the proxy pinned to `<supabase>/auth/v1/*` even if the segment rules
  // are ever loosened.
  const baseOrigin = new URL(base).origin;
  if (
    upstreamUrl.origin !== baseOrigin ||
    upstreamUrl.pathname !== canonicalPath ||
    !upstreamUrl.pathname.startsWith(AUTH_PATH_PREFIX)
  ) {
    return notFound();
  }

  // Read the body BEFORE anything else touches it, and only up to the cap:
  // `req.arrayBuffer()` would buffer whatever an anonymous caller chose to
  // send. Everything downstream — the classifier, the limiter, the upstream
  // fetch — works from these bounded bytes.
  let body: Uint8Array<ArrayBuffer> | undefined;
  if (!BODYLESS_METHODS.has(req.method)) {
    try {
      body = await readBoundedBody(req, MAX_BODY_BYTES);
    } catch (error) {
      if (error instanceof PayloadTooLargeError)
        return payloadTooLargeResponse();
      throw error;
    }
  }

  // Classify, refuse what cannot be keyed, and consume the budgets. Anything
  // but `null` is a refusal already spoken in GoTrue's dialect.
  const path = upstreamUrl.pathname.slice(AUTH_PATH_PREFIX.length);
  const refusal = await guardAuthRequest(req, {
    method: req.method,
    path,
    grantType: upstreamUrl.searchParams.get('grant_type'),
    body,
  });
  if (refusal) return refusal;

  const headers = new Headers();
  for (const name of REQUEST_HEADERS) {
    const value = req.headers.get(name);
    if (value !== null) headers.set(name, value);
  }

  let upstream: Response;
  let replyBody: BodyInit | null;
  try {
    // Share an in-flight /token?grant_type=refresh_token call with the server
    // and middleware clients so a waking browser tab and its API requests do
    // not send two concurrent refreshes for the same token to GoTrue.
    upstream = await sharedRefreshFetch(upstreamUrl, {
      method: req.method,
      headers,
      body,
      // /authorize and /verify answer 302; the redirect must reach the client
      // (after `rewriteUpstreamLocation`), not be followed here.
      redirect: 'manual',
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      cache: 'no-store',
    });
    replyBody =
      req.method === 'POST' && upstream.ok && SESSION_PATHS.has(path)
        ? withAccountStart(await upstream.text())
        : upstream.body;
  } catch (error) {
    console.error('[supabase-proxy] upstream fetch failed', error);
    // 502 is retryable for supabase clients, so apps surface their normal
    // network-error copy instead of hanging.
    return NextResponse.json(
      { error: 'upstream_unreachable' },
      { status: 502 }
    );
  }

  const responseHeaders = new Headers();
  for (const name of RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value !== null) responseHeaders.set(name, value);
  }

  // Never let the upstream choose which hosts our origin advertises: Supabase
  // targets are moved onto this proxy's path, internal hosts are refused.
  const location = upstream.headers.get('location');
  if (location !== null) {
    const rewritten = rewriteUpstreamLocation(location, upstreamUrl);
    if (rewritten === null) {
      console.error('[supabase-proxy] refused an upstream Location header');
      // A redirect with its target stripped is a dead end, so answer as the
      // gateway that refused it. A non-redirect just loses the header.
      if (upstream.status >= 300 && upstream.status < 400) {
        await upstream.body?.cancel();
        return NextResponse.json(
          { error: 'upstream_redirect_refused' },
          { status: 502 }
        );
      }
      responseHeaders.delete('location');
    } else {
      responseHeaders.set('location', rewritten);
    }
  }

  return new Response(replyBody, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

export {
  proxy as GET,
  proxy as POST,
  proxy as PUT,
  proxy as PATCH,
  proxy as DELETE,
  proxy as OPTIONS,
};
