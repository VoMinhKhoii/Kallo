import { unstable_getResponseFromNextConfig } from 'next/experimental/testing/server';
import { describe, expect, it } from 'vitest';

/**
 * The enforced CSP lives in `next.config.ts` `headers()` — the one place that
 * also covers prerendered shells and every path the proxy matcher skips. Pin
 * that it is there, on every path, and that it is the enforcing header.
 */

async function globalHeaders() {
  const { default: config } = await import('@/next.config');
  const rules = (await config.headers?.()) ?? [];
  const rule = rules.find((r) => r.source === '/(.*)');
  return Object.fromEntries(
    (rule?.headers ?? []).map(({ key, value }) => [key.toLowerCase(), value])
  );
}

describe('next.config headers()', () => {
  it('sends an ENFORCED Content-Security-Policy on every path', async () => {
    const headers = await globalHeaders();

    expect(headers['content-security-policy']).toContain(
      "frame-ancestors 'none'"
    );
    expect(headers['content-security-policy']).toContain(
      "script-src 'self' 'unsafe-inline'"
    );
    expect(headers).not.toHaveProperty('content-security-policy-report-only');
  });

  it('declares the reporting endpoint the policy reports to', async () => {
    const headers = await globalHeaders();

    expect(headers['reporting-endpoints']).toBe(
      'csp-endpoint="/api/csp-report"'
    );
    expect(headers['content-security-policy']).toContain(
      'report-to csp-endpoint'
    );
  });

  it('keeps the rest of the security headers beside it', async () => {
    const headers = await globalHeaders();

    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['x-content-type-options']).toBe('nosniff');
  });
});

describe('next.config', () => {
  it('does not announce the framework in X-Powered-By', async () => {
    const { default: config } = await import('@/next.config');

    expect(config.poweredByHeader).toBe(false);
  });

  it('leaves Next upgrades to their own PR, so no reminder stops an agent', async () => {
    const { default: config } = await import('@/next.config');

    expect(config.experimental?.agentUpgrade).toBe(false);
  });
});

describe('next.config redirects()', () => {
  it.each([
    ['/vn', '/vi'],
    ['/vn/pricing', '/vi/pricing'],
    ['/vn/docs/company/about?ref=x', '/vi/docs/company/about?ref=x'],
  ])('sends the country code %s to the Vietnamese page', async (from, to) => {
    const { default: nextConfig } = await import('@/next.config');

    const res = await unstable_getResponseFromNextConfig({
      url: `https://kallo.fit${from}`,
      nextConfig,
    });

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(`https://kallo.fit${to}`);
  });

  it('leaves a path that only starts with vn alone', async () => {
    const { default: nextConfig } = await import('@/next.config');

    const res = await unstable_getResponseFromNextConfig({
      url: 'https://kallo.fit/vnexpress',
      nextConfig,
    });

    expect(res.status).toBe(200);
  });
});
