import createMiddleware from 'next-intl/middleware';
import { type NextRequest, NextResponse } from 'next/server';
import { routing } from '@/i18n/routing';
import { isShortInvitePath } from '@/lib/app-links/open-app';
import { appendVaryAccept } from '@/lib/infra/http/accept';
import {
  markdownAlternatePath,
  negotiate,
  unknownAlternativePageTarget,
  unknownComparePageTarget,
  unknownDocsTarget,
  unknownFoodPageTarget,
  unknownToolPageTarget,
} from '@/lib/infra/http/negotiate';
import { updateSession } from '@/lib/infra/supabase/middleware';

const intlMiddleware = createMiddleware(routing);

const HEAD_METADATA_AGENT = 'facebookexternalhit';

function serveShortInvite(request: NextRequest) {
  const url = request.nextUrl.clone();
  const localized = intlMiddleware(request).headers.get('location');
  url.pathname = localized
    ? new URL(localized, request.url).pathname
    : `/${routing.defaultLocale}${url.pathname}`;
  const headers = new Headers(request.headers);
  if (!headers.has('sec-fetch-mode'))
    headers.set(
      'user-agent',
      `${headers.get('user-agent') ?? ''} ${HEAD_METADATA_AGENT}`
    );
  return updateSession(
    request,
    NextResponse.rewrite(url, { request: { headers } })
  );
}

// Paths that must reach Next without next-intl locale rewriting or the Supabase
// session refresh — the API surface and the locale-agnostic auth routes. They
// were previously excluded from the matcher entirely; they now pass through the
// matcher so the origin-lock below can protect them, then short-circuit before
// the intl/session logic to preserve their prior behaviour.
const SKIP_INTL_PREFIXES = [
  '/api',
  '/auth/callback',
  '/auth/verify',
  // The page the iOS app loads in a web view to get a Turnstile token.
  '/auth/turnstile',
  '/sw.js',
  '/offline.html',
  // Machine-readable metadata at fixed root paths. These must NOT be locale
  // rewritten — an agent asks for /openapi.json, and /en/openapi.json does not
  // exist. They stay inside the matcher (unlike robots.txt / sitemap.xml, which
  // are excluded from it) so the origin-lock still covers them.
  '/openapi.json',
  '/data/meal-calorie-variation.csv',
  '/data/meal-calorie-variation.json',
  '/.well-known',
  // The markdown variants the proxy rewrites TO. A direct request must not be
  // locale-rewritten into a path that does not exist.
  '/md',
];

function shouldSkipIntl(pathname: string) {
  return SKIP_INTL_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

// Constant-time compare — the origin-lock is the app's sole trust boundary, so
// avoid the first-differing-byte timing signal of `!==`. Pure string math, so
// it runs the same in the proxy's Node.js runtime and in the unit tests; only
// the secret's length leaks, which is not sensitive.
function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Cloud Run's startup probe reaches the container directly and cannot send the
 * origin secret (it would have to sit in plaintext in the revision spec). This
 * one path answers 200/503 from in-memory state with no body
 * (`app/api/startupz/route.ts`), so it is let through ahead of the lock, and
 * ahead of the "misconfigured" 503 below, which would otherwise fail every
 * probe. Exact match only.
 */
const STARTUP_PROBE_PATH = '/api/startupz';

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === STARTUP_PROBE_PATH) {
    return NextResponse.next();
  }

  // Origin-lock. In production the service sits behind Cloudflare, which injects
  // a shared secret header (X-Origin-Verify) on every proxied request via a
  // Transform Rule. Reject anything that did not arrive through Cloudflare so
  // the raw *.run.app URL cannot be hit directly, bypassing the edge WAF. When
  // ORIGIN_SHARED_SECRET is unset (local dev, preview, non-prod) the check is
  // skipped, so nothing off-Cloudflare breaks.
  const originSecret = process.env.ORIGIN_SHARED_SECRET;
  if (originSecret) {
    const provided = request.headers.get('x-origin-verify');
    if (provided === null || !timingSafeEqual(provided, originSecret)) {
      return new NextResponse('Forbidden', { status: 403 });
    }
  } else if (process.env.K_SERVICE) {
    // `K_SERVICE` is injected by Cloud Run and by nothing else, so its presence
    // means this process is a deployed revision — and a deployed revision with
    // no shared secret is an origin serving the open internet with its edge WAF
    // bypassable by anyone who learns the run.app hostname. Before this, that
    // failed OPEN: the check simply skipped, and the only symptom was silence.
    //
    // Safe to key on `K_SERVICE` because every Cloud Run pipeline in this repo
    // binds the secret — there is exactly one (`cloud-run-prod.yml`), and it
    // both mounts ORIGIN_SHARED_SECRET and now asserts the secret version
    // exists before deploying. A future preview pipeline that does not bind it
    // will 503 loudly on its first request, which is the correct way to find
    // out.
    console.error(
      '[proxy] ORIGIN_SHARED_SECRET is unset on Cloud Run — refusing to serve with the origin lock disabled.'
    );
    return new NextResponse('Origin lock misconfigured', { status: 503 });
  }

  // API + locale-agnostic auth routes: origin-locked above, but no locale
  // rewrite or session refresh (their behaviour when they were matcher-excluded).
  if (shouldSkipIntl(request.nextUrl.pathname)) {
    return NextResponse.next();
  }

  if (isShortInvitePath(request.nextUrl.pathname)) {
    return serveShortInvite(request);
  }

  // Markdown content negotiation (acceptmarkdown.com / RFC 9110 §12.5.1). Runs
  // before intl so a rewrite skips the locale machinery entirely; the decision
  // itself is a pure function in lib/infra/http/negotiate.ts.
  const negotiation = negotiate({
    pathname: request.nextUrl.pathname,
    accept: request.headers.get('accept'),
    method: request.method,
  });

  if (negotiation.kind === 'not-acceptable') {
    const response = new NextResponse(
      'Not Acceptable — this URL serves text/html and text/markdown.\n',
      { status: 406, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }
    );
    appendVaryAccept(response.headers);
    return response;
  }

  if (negotiation.kind !== 'pass') {
    const url = request.nextUrl.clone();
    url.pathname = negotiation.rewriteTo;
    url.search = '';
    // No `Vary` here: every rewrite target is the /md route handler, which sets
    // it on the response it produces. A second header line would say the same
    // thing twice.
    return NextResponse.rewrite(url);
  }

  // An unknown docs, food, calculator, alternatives or comparison page URL gets a real 404 from here, not from the
  // page: by the time the page can call `notFound()` the status is already 200.
  // After the negotiation above, so a markdown request for the same URL keeps
  // its own 404.
  const unknownPage =
    unknownDocsTarget(request.nextUrl.pathname) ??
    unknownFoodPageTarget(request.nextUrl.pathname) ??
    unknownToolPageTarget(request.nextUrl.pathname) ??
    unknownAlternativePageTarget(request.nextUrl.pathname) ??
    unknownComparePageTarget(request.nextUrl.pathname);
  if (unknownPage) {
    const url = request.nextUrl.clone();
    url.pathname = unknownPage;
    url.search = '';
    return NextResponse.rewrite(url);
  }

  // No CSP work here. The Content-Security-Policy is static and enforced from
  // `next.config.ts` `headers()` (lib/infra/security/csp.ts): pages are
  // prerendered shells that cannot carry a per-request nonce, so generating
  // one here was dead weight — it never reached the static HTML, and the
  // nonce-strict Report-Only policy it fed flagged every framework chunk on
  // every page view. If the authenticated app is ever rendered dynamically to
  // get a nonce policy, this is where that nonce would be minted again.
  const intlResponse = intlMiddleware(request);
  const response = await updateSession(request, intlResponse);

  // `/` has no page of its own: next-intl answers it with a redirect to a
  // locale chosen from the NEXT_LOCALE cookie, then Accept-Language. Without
  // `Vary` a cache that keys on the URL alone would hand the first visitor's
  // locale to everyone after them. The status stays whatever next-intl chose
  // (a 307): this only says what the answer depends on, and that it is not to
  // be stored.
  if (
    request.nextUrl.pathname === '/' &&
    response.status >= 300 &&
    response.status < 400
  ) {
    response.headers.append('Vary', 'Accept-Language, Cookie');
    response.headers.set('Cache-Control', 'no-store');
  }

  // Advertise the Markdown sibling on the pages that have one, so a client that
  // reads headers but never parses the HTML can still find it. The docs pages
  // also carry it in the document head via `alternates.types`.
  //
  // `Vary: Accept` is deliberately NOT set on this half of the pair, and not
  // because it is unwanted. Next owns `vary` on an app-router page render
  // (`setVaryHeader`, next/dist/server/base-server.js) and discards whatever
  // the proxy or `next.config.headers()` put there — verified against the
  // standalone production server, where the value was confirmed present on the
  // proxy response object and absent from the wire, for both `set` and
  // `append`. `Link` merges; `vary` does not. The Markdown and 406 responses,
  // which the /md route handler and this file own outright, DO carry it — and
  // those are the ones the acceptmarkdown convention asks for. Covering the
  // HTML half needs a Cloudflare Transform Rule until Next stops clobbering it.
  const alternate = markdownAlternatePath(request.nextUrl.pathname);
  if (alternate) {
    response.headers.append(
      'Link',
      `<${alternate}>; rel="alternate"; type="text/markdown"`
    );
  }

  return response;
}

export const config = {
  matcher: [
    // The origin-lock must run on everything that reaches Next — including /api
    // and the auth routes (see SKIP_INTL_PREFIXES) — so the matcher only omits
    // truly static public assets that need neither protection nor locale
    // rewriting. `robots.txt`, `sitemap.xml`, `feed.xml` and `llms.txt` are omitted so
    // next-intl does not rewrite the generated SEO routes to /{locale}/… —
    // each is a single fixed path that crawlers request at the origin root and
    // that has no locale-prefixed counterpart to redirect to. `.txt` covers the
    // IndexNow key file in `public/` (scripts/seo/indexnow.ts): the engines
    // reject a key file that answers with a redirect to /{locale}/….
    '/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|robots.txt|sitemap.xml|feed.xml|llms.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|mp4|geojson|txt)$).*)',
  ],
};
