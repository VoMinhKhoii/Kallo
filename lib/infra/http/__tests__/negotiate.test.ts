import { describe, expect, it } from 'vitest';
import {
  markdownAlternatePath,
  negotiate,
  unknownAlternativePageTarget,
  unknownComparePageTarget,
  unknownDocsTarget,
  unknownFoodPageTarget,
  unknownToolPageTarget,
} from '@/lib/infra/http/negotiate';

const MD = 'text/markdown';

function ask(pathname: string, accept: string | null = MD, extra = {}) {
  return negotiate({ pathname, accept, method: 'GET', ...extra });
}

describe('negotiate', () => {
  it('never negotiates an RSC payload request', () => {
    // RSC fetches advertise `text/x-component` and nothing else, so without
    // this they land in the 406 branch and every client-side navigation on the
    // site breaks. Detected from Accept, not the `RSC` header — Next strips
    // that before the proxy ever sees it.
    for (const accept of [
      'text/x-component',
      'text/x-component;q=1, */*;q=0.1',
      'TEXT/X-COMPONENT',
    ]) {
      expect(ask('/en/docs/overview', accept), accept).toEqual({
        kind: 'pass',
      });
      expect(ask('/en', accept), accept).toEqual({ kind: 'pass' });
      expect(ask('/en/nope', accept), accept).toEqual({ kind: 'pass' });
    }
  });

  it('never negotiates a non-GET request', () => {
    expect(ask('/en/docs/overview', MD, { method: 'POST' })).toEqual({
      kind: 'pass',
    });
  });

  it('passes through anything with no locale prefix', () => {
    // `/` and `/api/...` are intl's or the route handler's business.
    expect(ask('/')).toEqual({ kind: 'pass' });
    expect(ask('/nope')).toEqual({ kind: 'pass' });
  });

  it('rewrites a docs page to its markdown variant', () => {
    expect(ask('/en/docs/overview')).toEqual({
      kind: 'markdown',
      rewriteTo: '/md/en/docs/overview',
    });
    expect(ask('/vi/docs/logging/barcode')).toEqual({
      kind: 'markdown',
      rewriteTo: '/md/vi/docs/logging/barcode',
    });
  });

  it('rewrites the landing page to its markdown variant', () => {
    expect(ask('/en')).toEqual({ kind: 'markdown', rewriteTo: '/md/en/index' });
  });

  it('serves HTML when HTML is what was asked for', () => {
    expect(ask('/en/docs/overview', 'text/html')).toEqual({ kind: 'pass' });
    expect(ask('/en/docs/overview', '*/*')).toEqual({ kind: 'pass' });
    expect(ask('/en/docs/overview', null)).toEqual({ kind: 'pass' });
  });

  it('honours an explicit .md URL whatever the Accept header says', () => {
    // This is what `Link: rel="alternate"` points at, and a crawler following
    // that link may send no Accept header at all.
    expect(ask('/en/docs/overview.md', null)).toEqual({
      kind: 'markdown',
      rewriteTo: '/md/en/docs/overview',
    });
    expect(ask('/en/docs/overview.md', 'text/html')).toEqual({
      kind: 'markdown',
      rewriteTo: '/md/en/docs/overview',
    });
    expect(ask('/en.md', null)).toEqual({
      kind: 'markdown',
      rewriteTo: '/md/en/index',
    });
  });

  it('404s an unknown .md URL in markdown', () => {
    expect(ask('/en/docs/not-a-real-page.md', null)).toEqual({
      kind: 'markdown-not-found',
      rewriteTo: '/md/en/not-found',
    });
  });

  it('answers an unknown path with a markdown 404', () => {
    expect(ask('/en/nope')).toEqual({
      kind: 'markdown-not-found',
      rewriteTo: '/md/en/not-found',
    });
    expect(ask('/en/docs/no-such-doc')).toEqual({
      kind: 'markdown-not-found',
      rewriteTo: '/md/en/not-found',
    });
  });

  it('lets real pages with no markdown form fall through to HTML', () => {
    // These exist; they simply have no markdown representation. Answering with
    // a 404 would be a lie about the URL.
    for (const path of [
      '/en/dashboard',
      '/en/nutrition',
      '/vi/circle/friends',
      '/en/invite/abc',
      '/vi/join/10101010-1010-4010-8010-000000000915',
      '/en/reset-password',
    ]) {
      expect(ask(path)).toEqual({ kind: 'pass' });
    }
  });

  it('serves the public pages outside the docs as markdown', () => {
    for (const path of [
      '/en/pricing',
      '/vi/pricing',
      '/en/calories',
      '/en/calories/chicken-burrito',
      '/vi/calories/pho-bo',
      '/en/tools',
      '/vi/tools/tdee-calculator',
      '/en/data/meal-calorie-variation',
      '/en/compare/kallo-vs-cal-ai',
      '/en/alternatives/myfitnesspal',
    ]) {
      const [, locale, ...rest] = path.split('/');
      const rewriteTo = `/md/${locale}/${rest.join('/')}`;
      expect(ask(path), path).toEqual({ kind: 'markdown', rewriteTo });
      expect(ask(`${path}.md`, null), `${path}.md`).toEqual({
        kind: 'markdown',
        rewriteTo,
      });
      expect(markdownAlternatePath(path), path).toBe(`${path}.md`);
    }
  });

  it('answers a mistyped page under those folders with the markdown 404', () => {
    for (const path of [
      '/en/calories/no-such-dish',
      // Each locale has its own dishes.
      '/en/calories/pho-bo',
      '/en/tools/no-such-tool',
      '/en/data/meal-calorie-variation/extra',
      // The comparison and alternatives pages are English only.
      '/vi/compare/kallo-vs-cal-ai',
      '/vi/alternatives/myfitnesspal',
      '/en/compare',
      '/en/pricing/annual',
    ]) {
      const [, locale] = path.split('/');
      expect(ask(path), path).toEqual({
        kind: 'markdown-not-found',
        rewriteTo: `/md/${locale}/not-found`,
      });
      expect(markdownAlternatePath(path), path).toBeNull();
    }
  });

  it('returns 406 only where a markdown variant is on offer', () => {
    expect(ask('/en/docs/overview', 'application/pdf')).toEqual({
      kind: 'not-acceptable',
    });
    expect(ask('/en', 'application/pdf')).toEqual({ kind: 'not-acceptable' });
    // Not eager elsewhere: a spec-correct default beats rejecting a client over
    // a header it probably did not mean literally.
    expect(ask('/en/dashboard', 'application/pdf')).toEqual({ kind: 'pass' });
    expect(ask('/en/nope', 'application/pdf')).toEqual({ kind: 'pass' });
  });
});

describe('markdownAlternatePath', () => {
  it('names the .md sibling for pages that have one', () => {
    expect(markdownAlternatePath('/en/docs/overview')).toBe(
      '/en/docs/overview.md'
    );
    expect(markdownAlternatePath('/vi')).toBe('/vi.md');
  });

  it('is null for everything else', () => {
    expect(markdownAlternatePath('/en/dashboard')).toBeNull();
    expect(markdownAlternatePath('/en/docs/no-such-doc')).toBeNull();
    expect(markdownAlternatePath('/')).toBeNull();
  });
});

describe('unknownDocsTarget', () => {
  it('sends a docs URL that names no page to a path no route owns', () => {
    // Each of these answered 200 + noindex before: the slug list is exact.
    for (const pathname of [
      '/en/docs/does-not-exist',
      '/en/docs/Overview',
      '/en/docs/overview.html',
      '/en/docs/overview/extra',
      '/en/docs/logging',
    ]) {
      expect(unknownDocsTarget(pathname), pathname).toBe('/en/not-found');
    }
    expect(unknownDocsTarget('/vi/docs/legal/zzz')).toBe('/vi/not-found');
  });

  it('leaves every real docs page, with or without a trailing slash', () => {
    expect(unknownDocsTarget('/en/docs/overview')).toBeNull();
    expect(unknownDocsTarget('/vi/docs/logging/barcode')).toBeNull();
    expect(unknownDocsTarget('/en/docs/overview/')).toBeNull();
  });

  it('reads the slug the way Next does, percent-escapes decoded', () => {
    // These reach the page as `overview` and `logging/describe-a-meal`.
    expect(unknownDocsTarget('/en/docs/%6fverview')).toBeNull();
    expect(
      unknownDocsTarget('/en/docs/logging/describe%2Da%2Dmeal')
    ).toBeNull();
    expect(unknownDocsTarget('/en/docs/logging%2Fbarcode')).toBeNull();
    // Decoding does not make an unknown slug real, and a malformed escape is
    // Next's to answer rather than ours.
    expect(unknownDocsTarget('/en/docs/%4Fverview')).toBe('/en/not-found');
    expect(unknownDocsTarget('/en/docs/%E0%A4%A')).toBeNull();
  });

  it('is null for everything that is not under /{locale}/docs/', () => {
    for (const pathname of [
      '/',
      '/en',
      '/en/docs',
      '/en/pricing',
      '/en/dashboard',
      '/docs/nope',
      '/fr/docs/nope',
      '/en/documents/nope',
    ]) {
      expect(unknownDocsTarget(pathname), pathname).toBeNull();
    }
  });
});

describe('unknownFoodPageTarget', () => {
  it('leaves the hub and a published page, with or without a trailing slash', () => {
    expect(unknownFoodPageTarget('/en/calories')).toBeNull();
    expect(unknownFoodPageTarget('/en/calories/')).toBeNull();
    expect(unknownFoodPageTarget('/en/calories/chicken-burrito')).toBeNull();
    expect(unknownFoodPageTarget('/en/calories/chicken-burrito/')).toBeNull();
    expect(unknownFoodPageTarget('/en/calories/chicken%2Dburrito')).toBeNull();
  });

  it('leaves the Vietnamese hub and pages the same way', () => {
    expect(unknownFoodPageTarget('/vi/calories')).toBeNull();
    expect(unknownFoodPageTarget('/vi/calories/')).toBeNull();
    expect(unknownFoodPageTarget('/vi/calories/pho-bo')).toBeNull();
    expect(unknownFoodPageTarget('/vi/calories/pho-bo/')).toBeNull();
    expect(unknownFoodPageTarget('/vi/calories/com-tam-suon')).toBeNull();
  });

  it('gives every other /calories URL the real 404', () => {
    for (const pathname of [
      '/en/calories/Chicken-Burrito',
      '/en/calories/chicken-burrito/extra',
      '/en/calories/toString',
    ]) {
      expect(unknownFoodPageTarget(pathname), pathname).toBe('/en/not-found');
    }
    for (const pathname of [
      '/vi/calories/Pho-Bo',
      '/vi/calories/phở-bò',
      '/vi/calories/pho-bo/extra',
      '/vi/calories/toString',
    ]) {
      expect(unknownFoodPageTarget(pathname), pathname).toBe('/vi/not-found');
    }
  });

  it('serves each slug under its own locale only', () => {
    // The two locales list different dishes, not translations of each other.
    expect(unknownFoodPageTarget('/en/calories/pho-bo')).toBe('/en/not-found');
    expect(unknownFoodPageTarget('/vi/calories/chicken-burrito')).toBe(
      '/vi/not-found'
    );
    expect(unknownFoodPageTarget('/vi/calories/pho')).toBe('/vi/not-found');
  });

  it('is null outside /{locale}/calories and for a malformed escape', () => {
    for (const pathname of [
      '/',
      '/en',
      '/en/caloriesx',
      '/en/docs/overview',
      '/calories/chicken-burrito',
      '/en/calories/%E0%A4%A',
    ]) {
      expect(unknownFoodPageTarget(pathname), pathname).toBeNull();
    }
  });
});

describe('unknownToolPageTarget', () => {
  it('leaves the hub and every real tool, in both locales', () => {
    for (const pathname of [
      '/en/tools',
      '/en/tools/',
      '/vi/tools',
      '/en/tools/tdee-calculator',
      '/vi/tools/bmi-calculator/',
      '/en/tools/tdee%2Dcalculator',
    ]) {
      expect(unknownToolPageTarget(pathname), pathname).toBeNull();
    }
  });

  it('gives every other /tools URL the real 404', () => {
    expect(unknownToolPageTarget('/en/tools/bmr-calculator')).toBe(
      '/en/not-found'
    );
    expect(unknownToolPageTarget('/vi/tools/tdee-calculator/extra')).toBe(
      '/vi/not-found'
    );
  });

  it('is null outside /{locale}/tools and for a malformed escape', () => {
    for (const pathname of [
      '/',
      '/en/toolsx',
      '/tools/tdee-calculator',
      '/en/tools/%E0%A4%A',
    ]) {
      expect(unknownToolPageTarget(pathname), pathname).toBeNull();
    }
  });
});

describe('unknownAlternativePageTarget', () => {
  it('leaves the real English page', () => {
    for (const pathname of [
      '/en/alternatives/cal-ai',
      '/en/alternatives/cal-ai/',
      '/en/alternatives/cal%2Dai',
      '/en/alternatives/myfitnesspal',
    ]) {
      expect(unknownAlternativePageTarget(pathname), pathname).toBeNull();
    }
  });

  it('gives the bare folder, other slugs and Vietnamese URLs the real 404', () => {
    for (const [pathname, target] of [
      ['/en/alternatives', '/en/not-found'],
      ['/en/alternatives/', '/en/not-found'],
      ['/en/alternatives/lose-it', '/en/not-found'],
      ['/en/alternatives/cal-ai/extra', '/en/not-found'],
      ['/vi/alternatives/cal-ai', '/vi/not-found'],
    ]) {
      expect(unknownAlternativePageTarget(pathname), pathname).toBe(target);
    }
  });

  it('is null outside /{locale}/alternatives and for a malformed escape', () => {
    expect(unknownAlternativePageTarget('/en/alternativesx')).toBeNull();
    expect(
      unknownAlternativePageTarget('/en/tools/tdee-calculator')
    ).toBeNull();
    expect(
      unknownAlternativePageTarget('/en/alternatives/%E0%A4%A')
    ).toBeNull();
  });
});

describe('unknownComparePageTarget', () => {
  it('leaves the real English pages', () => {
    for (const pathname of [
      '/en/compare/kallo-vs-cal-ai',
      '/en/compare/kallo-vs-myfitnesspal/',
    ]) {
      expect(unknownComparePageTarget(pathname), pathname).toBeNull();
    }
  });

  it('gives the bare folder, other slugs and Vietnamese URLs the real 404', () => {
    for (const [pathname, target] of [
      ['/en/compare', '/en/not-found'],
      ['/en/compare/kallo-vs-lose-it', '/en/not-found'],
      ['/vi/compare/kallo-vs-cal-ai', '/vi/not-found'],
    ]) {
      expect(unknownComparePageTarget(pathname), pathname).toBe(target);
    }
  });

  it('is null outside /{locale}/compare', () => {
    expect(unknownComparePageTarget('/en/comparex')).toBeNull();
    expect(unknownComparePageTarget('/en/alternatives/cal-ai')).toBeNull();
  });
});
