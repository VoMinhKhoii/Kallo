import createMDX from '@next/mdx';
import { withSentryConfig } from '@sentry/nextjs/config';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
// Relative, not `@/`: next.config is compiled outside the app bundle, so it
// does not lean on the tsconfig path aliases.
import { cspHeaders } from './lib/infra/security/csp';
import pkg from './package.json';

const nextConfig: NextConfig = {
  output: 'standalone',
  // No `X-Powered-By: Next.js` on responses: it names the framework for no
  // reader's benefit.
  poweredByHeader: false,
  // Every static asset URL carries `?dpl=<commit sha>` (the image tag), so no
  // two builds share an asset URL. Next answers a missing `/_next/static` file
  // with a 404 marked `s-maxage=31536000`, and Cloudflare keeps that 404 for
  // a year: on 2026-11-18 a request for a chunk the live build lacked pinned a
  // 404 that a later build, reusing the chunk's content-hashed name, then
  // served to every English page. It also turns on Next's version-skew
  // protection: a tab from an older deploy does a full load instead of
  // fetching assets that no longer exist. Unset (local, CI's Build job): no
  // query, no change.
  deploymentId: process.env.NEXT_DEPLOYMENT_ID || undefined,
  // postgres.js loads with Node's own `require` instead of being bundled, so
  // Sentry's postgresJsIntegration (on by default) can patch it and server
  // traces show each query's time. Bundled, the patch never applied and
  // traced API requests showed one opaque "executing api route" span.
  serverExternalPackages: ['postgres'],
  // Instant Navigations (Next 16.3). Cache Components prerenders a static shell
  // for every route — request-time data (cookies, the Supabase session, search
  // params) streams in behind <Suspense> — and keeps visited routes alive with
  // React <Activity> instead of unmounting them. Nothing is cached unless it is
  // marked `'use cache'`. Partial Prefetching then prefetches one reusable
  // App Shell per route instead of one prefetch per visible link. See
  // docs/ARCHITECTURE.md ("Rendering and caching").
  cacheComponents: true,
  partialPrefetching: true,
  cacheLife: {
    // For `'use cache'` results computed from the build's own files — the docs
    // sources under content/, which the standalone image does NOT ship. They
    // must never be recomputed at runtime (it would ENOENT), so they never
    // revalidate or expire while a deployment runs; a new deploy rebuilds
    // them. This is the Cache Components equivalent of `force-static`.
    deployment: { stale: 300, revalidate: Infinity, expire: Infinity },
  },
  typescript: {
    // Next 16.3 type-checks the build with the TypeScript CLI by default
    // (`experimental.useTypeScriptCli`), which checks every file the tsconfig
    // includes. The old in-process checker skipped `__tests__/` and `*.test.*`
    // diagnostics; the CLI does not, and in the Docker build — whose context
    // drops `vitest.setup.ts`, where the jest-dom matcher types come from —
    // every test using those matchers fails the build. `tsconfig.build.json`
    // leaves the tests out, so the build checks what ships. CI's Type Check
    // job still runs `tsc` over everything with `tsconfig.json`.
    tsconfigPath: 'tsconfig.build.json',
    // The CI image build sets this: CI's Build job runs this same check, so
    // the image build would only repeat it (~20s).
    ignoreBuildErrors: process.env.SKIP_NEXT_TYPECHECK === '1',
  },
  experimental: {
    agentUpgrade: false,
    // OCR sends at most 4 MiB of decoded image bytes as base64 (~5.34 MiB).
    serverActions: { bodySizeLimit: '6mb' },
  },
  // Surfaced to the client so in-app feedback can record which app version a
  // report came from.
  env: {
    NEXT_PUBLIC_APP_VERSION: pkg.version,
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          // Stops a browser from re-deciding what a response is. Without it a
          // user-supplied file served with the wrong type can be sniffed into
          // executable HTML.
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          // Full URL to same-origin, origin only cross-origin. Our paths carry
          // waitlist confirmation tokens and invite slugs; a full Referer would
          // hand those to every third-party host a page links to.
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          // The legacy twin of the CSP's `frame-ancestors 'none'`, for
          // browsers that predate it. Nothing frames our own pages: we embed
          // Paddle and Google Identity, never the reverse.
          { key: 'X-Frame-Options', value: 'DENY' },
          // `camera=(self)`, not `()`: the OCR label scanner calls
          // `getUserMedia` from our own page (hooks/meals/entry/
          // use-ocr-camera.ts). Nothing uses the microphone or geolocation, and
          // no embedded third party needs any of the three.
          {
            key: 'Permissions-Policy',
            value: 'camera=(self), microphone=(), geolocation=()',
          },
          // The ENFORCED Content-Security-Policy + its Reporting-Endpoints.
          // Static and nonce-free on purpose, and set here rather than in
          // proxy.ts so it also covers prerendered shells and every path the
          // proxy matcher skips. Why it has no nonce, and what that costs:
          // lib/infra/security/csp.ts.
          ...cspHeaders(process.env.NODE_ENV === 'development'),
          // NO Strict-Transport-Security here on purpose. Cloudflare owns HSTS
          // for kallo.fit and is the single authority for it: a two-year
          // `includeSubDomains` policy emitted by the app would be pinned in
          // every visitor's browser and would outlive any rollback at the edge.
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: '/vn/:path*',
        destination: '/vi/:path*',
        permanent: false,
      },
      // Settings is a dialog over the app (`?settings=<page>`), not a route.
      // Keep old links (bookmarks, PWA shortcuts, the routed tabs before
      // that) opening it, over Today. Temporary: the URL contract may move.
      {
        source: '/:locale(en|vi)/settings',
        destination: '/:locale/dashboard?settings=',
        permanent: false,
      },
      {
        source: '/:locale(en|vi)/settings/:page(profile|account)',
        destination: '/:locale/dashboard?settings=:page',
        permanent: false,
      },
      // The legal pages moved into the docs site. These redirects are
      // load-bearing, not tidiness: the Flutter About screen and the App Store
      // / Google Play listings point at kallo.fit/privacy and /terms, and a
      // store listing URL cannot be changed retroactively for installed apps.
      {
        source: '/:locale(en|vi)/terms',
        destination: '/:locale/docs/legal/terms',
        permanent: true,
      },
      {
        source: '/:locale(en|vi)/privacy',
        destination: '/:locale/docs/legal/privacy',
        permanent: true,
      },
      // /about and /contact are the URLs a person types and an AI agent guesses
      // when checking whether a business is real. The pages themselves live in
      // the docs tree — same as the legal pages — so they get the sidebar, the
      // sitemap entry, the llms.txt line and the Markdown representation for
      // free. Not `permanent`: if either ever becomes a standalone marketing
      // page, a 308 cached in every visitor's browser would be hard to undo.
      {
        source: '/:locale(en|vi)/about',
        destination: '/:locale/docs/company/about',
        permanent: false,
      },
      {
        source: '/:locale(en|vi)/contact',
        destination: '/:locale/docs/company/contact',
        permanent: false,
      },
      // The docs hub was removed — the footer carries the full tree, so a
      // landing page listing it again was a second copy of the same thing.
      // /docs stays a working URL because it is the one people type, and the
      // landing footer, the header lockup and every breadcrumb used to point
      // at it. Not `permanent`: if a hub ever comes back, a 308 cached in
      // every visitor's browser would be very hard to undo.
      {
        source: '/:locale(en|vi)/docs',
        destination: '/:locale/docs/overview',
        permanent: false,
      },
    ];
  },
};

// Docs pages are authored as MDX under /content and imported by the
// `app/[locale]/docs/[...slug]` route — they are never routed as pages, so
// `pageExtensions` stays untouched.
//
// Every plugin is referenced by NAME, not by an imported function. Turbopack
// (the Next 16 default) serializes loader options, so a function value cannot
// survive the hop; `@next/mdx`'s loader resolves these strings itself, which
// keeps one config working under both Turbopack and webpack.
const withMDX = createMDX({
  options: {
    remarkPlugins: [
      'remark-gfm',
      'remark-frontmatter',
      ['remark-mdx-frontmatter', { name: 'frontmatter' }],
    ],
    rehypePlugins: [
      'rehype-slug',
      [
        'rehype-autolink-headings',
        {
          behavior: 'append',
          // The anchor is decoration for pointer users; it carries no
          // information a screen reader or keyboard user needs, and the
          // heading text is already the link target.
          properties: {
            className: ['heading-anchor'],
            tabIndex: -1,
            'aria-hidden': 'true',
          },
          content: {
            type: 'element',
            tagName: 'span',
            properties: {},
            children: [{ type: 'text', value: '#' }],
          },
        },
      ],
    ],
  },
});

const withNextIntl = createNextIntlPlugin('./i18n/request.ts');

// Sentry wraps outermost. Source maps are uploaded (then deleted from the
// build, so they are never served) ONLY when `SENTRY_AUTH_TOKEN` is present —
// the CI image build passes it as a BuildKit secret. Without it the build is
// unchanged: no upload, no network, no failure. `SENTRY_ORG` /
// `SENTRY_PROJECT` come from the environment the same way.
export default withSentryConfig(withNextIntl(withMDX(nextConfig)), {
  silent: !process.env.CI,
  telemetry: false,
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
  release: {
    name: pkg.version,
    create: Boolean(process.env.SENTRY_AUTH_TOKEN),
  },
  widenClientFileUpload: true,
});
