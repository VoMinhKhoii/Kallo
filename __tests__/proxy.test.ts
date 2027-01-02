import { readdirSync } from 'node:fs';
import path from 'node:path';
import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * The origin lock is the app's only trust boundary, so its three states are
 * worth pinning: enforced, misconfigured, and deliberately off.
 *
 * Everything downstream of the lock (next-intl, the Supabase session refresh)
 * is mocked to a pass-through — this file is about which requests get past the
 * gate, not about what happens after.
 */

// What next-intl answers with; a test swaps it for a locale redirect.
const intl = vi.hoisted(() => ({
  respond: (): NextResponse => NextResponse.next(),
}));

vi.mock('next-intl/middleware', () => ({
  default: () => () => intl.respond(),
}));
vi.mock('@/i18n/routing', () => ({ routing: { locales: ['en'] } }));
vi.mock('@/lib/infra/supabase/middleware', () => ({
  updateSession: async (_request: NextRequest, response: NextResponse) =>
    response,
}));

const consoleError = vi
  .spyOn(console, 'error')
  .mockImplementation(() => undefined);

const { proxy } = await import('@/proxy');

function request(path = '/api/healthz', headers: Record<string, string> = {}) {
  const url = new URL(`https://kallo.fit${path}`);
  const req = new Request(url, { headers }) as unknown as { nextUrl?: unknown };
  // `NextURL` is a URL that can `clone()`, which the rewrites rely on.
  req.nextUrl = Object.assign(url, { clone: () => new URL(url.href) });
  return req as unknown as NextRequest;
}

afterEach(() => {
  vi.unstubAllEnvs();
  consoleError.mockClear();
  intl.respond = () => NextResponse.next();
});

describe('origin lock', () => {
  it('passes a request carrying the shared secret', async () => {
    vi.stubEnv('ORIGIN_SHARED_SECRET', 'topsecret');

    const res = await proxy(
      request('/api/healthz', {
        'x-origin-verify': 'topsecret',
      })
    );

    expect(res.status).toBe(200);
  });

  it('rejects a request that did not come through Cloudflare', async () => {
    vi.stubEnv('ORIGIN_SHARED_SECRET', 'topsecret');

    expect((await proxy(request())).status).toBe(403);
    expect(
      (await proxy(request('/api/healthz', { 'x-origin-verify': 'wrong' })))
        .status
    ).toBe(403);
  });

  // Failing OPEN here meant a deployed revision with a missing secret binding
  // served the whole internet with its edge WAF bypassable, and said nothing.
  it('refuses to serve on Cloud Run when the secret is unset', async () => {
    vi.stubEnv('ORIGIN_SHARED_SECRET', '');
    vi.stubEnv('K_SERVICE', 'kallo-prod');

    const res = await proxy(request());

    expect(res.status).toBe(503);
    expect(await res.text()).toBe('Origin lock misconfigured');
    expect(consoleError).toHaveBeenCalledWith(
      expect.stringContaining('ORIGIN_SHARED_SECRET is unset on Cloud Run')
    );
  });

  // Cloud Run's startup probe cannot send the secret; only its exact path
  // passes without it, and only ahead of the lock.
  it('lets the startup probe through without the secret, and nothing beside it', async () => {
    vi.stubEnv('ORIGIN_SHARED_SECRET', 'topsecret');
    expect((await proxy(request('/api/startupz'))).status).toBe(200);
    for (const path of [
      '/api/startupz/',
      '/api/startupz/x',
      '/api/startupzz',
      '/api/STARTUPZ',
      '/en/api/startupz',
    ]) {
      expect((await proxy(request(path))).status).toBe(403);
    }

    // On a revision whose secret binding is missing, the probe still starts
    // the container; every other request still gets the 503.
    vi.stubEnv('ORIGIN_SHARED_SECRET', '');
    vi.stubEnv('K_SERVICE', 'kallo-prod');
    expect((await proxy(request('/api/startupz'))).status).toBe(200);
    expect((await proxy(request('/api/healthz'))).status).toBe(503);
  });

  it('skips the lock entirely off Cloud Run, so local dev still works', async () => {
    vi.stubEnv('ORIGIN_SHARED_SECRET', '');
    vi.stubEnv('K_SERVICE', '');

    const res = await proxy(request());

    expect(res.status).toBe(200);
    expect(consoleError).not.toHaveBeenCalled();
  });
});

describe('offline fallback files', () => {
  const files = ['/sw.js', '/offline.html'];

  it('serves them at the root instead of redirecting to a locale', async () => {
    intl.respond = () =>
      NextResponse.redirect('https://kallo.fit/en/redirected', 307);

    for (const file of files) {
      const res = await proxy(request(file));
      expect(res.status, file).toBe(200);
      expect(res.headers.get('location'), file).toBeNull();
    }
  });

  it('keeps them behind the origin lock', async () => {
    vi.stubEnv('ORIGIN_SHARED_SECRET', 'topsecret');

    for (const file of files) {
      expect((await proxy(request(file))).status, file).toBe(403);
    }
  });
});

// The CSP is enforced statically from next.config.ts `headers()` (see
// __tests__/next-config.test.ts), not here: prerendered shells cannot carry a
// per-request nonce, so the proxy no longer mints one or sets any CSP.
describe('page responses', () => {
  function pageRequest(path: string) {
    return request(path, { accept: 'text/html' });
  }

  it('sets no CSP of its own and leaves no nonce on the request', async () => {
    vi.stubEnv('ORIGIN_SHARED_SECRET', '');
    vi.stubEnv('K_SERVICE', '');
    const req = pageRequest('/en/docs/overview');

    const res = await proxy(req);

    expect(res.status).toBe(200);
    // A proxy-set header would sit beside the next.config one and the
    // browser would enforce BOTH — the stricter nonce one refusing every
    // framework chunk of the static shell.
    expect(res.headers.get('content-security-policy')).toBeNull();
    expect(res.headers.get('content-security-policy-report-only')).toBeNull();
    expect(req.headers.get('x-nonce')).toBeNull();
    expect(req.headers.get('content-security-policy')).toBeNull();
  });

  // Browsers POST violation reports without cookies; the collector must get
  // through the proxy like any other /api route — no locale rewrite, no
  // session work — and stay behind the origin lock.
  it('passes CSP reports straight through, still origin-locked', async () => {
    vi.stubEnv('ORIGIN_SHARED_SECRET', 'topsecret');

    expect((await proxy(request('/api/csp-report'))).status).toBe(403);
    const res = await proxy(
      request('/api/csp-report', { 'x-origin-verify': 'topsecret' })
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('x-middleware-rewrite')).toBeNull();
  });

  it('advertises the Markdown sibling of a docs page', async () => {
    vi.stubEnv('ORIGIN_SHARED_SECRET', '');
    vi.stubEnv('K_SERVICE', '');

    const res = await proxy(pageRequest('/en/docs/overview'));

    expect(res.headers.get('link')).toContain('type="text/markdown"');
  });

  it.each([
    '/openapi.json',
    '/data/meal-calorie-variation.csv',
    '/data/meal-calorie-variation.json',
  ])('leaves %s without locale handling', async (pathname) => {
    vi.stubEnv('ORIGIN_SHARED_SECRET', '');
    vi.stubEnv('K_SERVICE', '');

    intl.respond = () =>
      NextResponse.redirect('https://kallo.fit/vi', { status: 307 });
    const res = await proxy(pageRequest(pathname));

    expect(res.status).toBe(200);
    expect(res.headers.get('x-middleware-rewrite')).toBeNull();
  });

  // `/` redirects to a locale chosen from the cookie, then Accept-Language, so
  // the answer depends on request headers a cache must be told about.
  it('marks the locale redirect at the root as varying and uncacheable', async () => {
    vi.stubEnv('ORIGIN_SHARED_SECRET', '');
    vi.stubEnv('K_SERVICE', '');
    intl.respond = () =>
      NextResponse.redirect('https://kallo.fit/vi', { status: 307 });

    const res = await proxy(pageRequest('/'));

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://kallo.fit/vi');
    expect(res.headers.get('vary')).toBe('Accept-Language, Cookie');
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it('adds nothing to other responses', async () => {
    vi.stubEnv('ORIGIN_SHARED_SECRET', '');
    vi.stubEnv('K_SERVICE', '');
    // A page render at the root, and a redirect anywhere else.
    expect((await proxy(pageRequest('/'))).headers.get('vary')).toBeNull();
    intl.respond = () =>
      NextResponse.redirect('https://kallo.fit/en/docs/overview', {
        status: 307,
      });

    const res = await proxy(pageRequest('/en/docs'));

    expect(res.headers.get('vary')).toBeNull();
    expect(res.headers.get('cache-control')).toBeNull();
  });

  // A slug the build did not list is served from a shell that has already sent
  // a 200, so the page cannot turn it into a 404. The proxy does, by rewriting
  // to a path no route owns; the locale catch-all then answers 404.
  it('rewrites an unknown docs URL to the branded 404 path', async () => {
    vi.stubEnv('ORIGIN_SHARED_SECRET', '');
    vi.stubEnv('K_SERVICE', '');

    const res = await proxy(pageRequest('/en/docs/does-not-exist'));

    expect(res.headers.get('x-middleware-rewrite')).toBe(
      'https://kallo.fit/en/not-found'
    );
  });

  it('leaves real docs pages and markdown requests alone', async () => {
    vi.stubEnv('ORIGIN_SHARED_SECRET', '');
    vi.stubEnv('K_SERVICE', '');

    const page = await proxy(pageRequest('/en/docs/overview'));
    expect(page.headers.get('x-middleware-rewrite')).toBeNull();

    // A markdown request for the unknown URL gets the markdown 404, not HTML.
    const markdown = await proxy(
      request('/en/docs/does-not-exist', { accept: 'text/markdown' })
    );
    expect(markdown.headers.get('x-middleware-rewrite')).toBe(
      'https://kallo.fit/md/en/not-found'
    );
  });
});

describe('short invite links', () => {
  const code = '/i/7kq2mxp9wb';

  it('serves the visitor’s language at the address that was shared', async () => {
    intl.respond = () =>
      NextResponse.redirect('https://origin.internal/vi/i/7kq2mxp9wb', 307);

    const res = await proxy(request(code, { 'sec-fetch-mode': 'navigate' }));

    expect(res.status).toBe(200);
    expect(res.headers.get('location')).toBeNull();
    expect(res.headers.get('x-middleware-rewrite')).toBe(
      'https://kallo.fit/vi/i/7kq2mxp9wb'
    );
  });

  it.each([
    [{ 'user-agent': 'SomeChat/1.0' }, 'SomeChat/1.0 facebookexternalhit'],
    [
      { 'user-agent': 'Mozilla/5.0 (iPhone)', 'sec-fetch-mode': 'navigate' },
      'Mozilla/5.0 (iPhone)',
    ],
  ])(
    'puts the preview tags in the head for anything that is not a browser',
    async (headers, agent) => {
      intl.respond = () =>
        NextResponse.redirect('https://kallo.fit/en/i/7kq2mxp9wb', 307);

      const res = await proxy(request(code, headers));

      expect(res.headers.get('x-middleware-request-user-agent')).toBe(agent);
    }
  );

  it('stays behind the origin lock', async () => {
    vi.stubEnv('ORIGIN_SHARED_SECRET', 'topsecret');
    expect((await proxy(request(code))).status).toBe(403);
  });
});

describe('matcher', () => {
  it('lets the landing media through without a locale redirect', async () => {
    const { config } = await import('../proxy');
    const [pattern] = config.matcher;
    const matches = (path: string) => new RegExp(`^${pattern}$`).test(path);

    expect(matches('/landing/video/en/log.mp4')).toBe(false);
    expect(matches('/landing/hero/stacks-of-wheat-1920.avif')).toBe(false);
    expect(matches('/en/pricing')).toBe(true);
  });
});

describe('routes under app/auth', () => {
  const authRoutes = readdirSync(path.join(process.cwd(), 'app/auth'), {
    recursive: true,
    encoding: 'utf8',
  })
    .filter((file) => ['route.ts', 'page.tsx'].includes(path.basename(file)))
    .map((file) =>
      ['/auth', ...path.dirname(file).split(path.sep)]
        .filter((segment) => segment !== '.' && !/^\(.*\)$/.test(segment))
        .map((segment) => segment.replace(/^\[+\.*(.*?)\]+$/, '$1'))
        .join('/')
    );

  it('finds the routes it guards', () => {
    expect(authRoutes).toContain('/auth/callback');
  });

  it.each(authRoutes)('%s is never handed to next-intl', async (route) => {
    vi.stubEnv('ORIGIN_SHARED_SECRET', '');
    vi.stubEnv('K_SERVICE', '');
    intl.respond = () =>
      NextResponse.redirect(new URL(`https://kallo.fit/en${route}`));

    const res = await proxy(request(route));

    expect(res.status).toBe(200);
    expect(res.headers.get('location')).toBeNull();
  });
});
