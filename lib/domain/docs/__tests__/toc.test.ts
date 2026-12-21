import GithubSlugger from 'github-slugger';
import { describe, expect, it, vi } from 'vitest';
import { getToc } from '@/lib/domain/docs/toc';

// `cacheLife()` only works inside a Next render; the caching itself is Next's
// concern, so here it is a no-op and the function runs as plain code.
vi.mock('next/cache', () => ({ cacheLife: () => undefined }));

describe('getToc', () => {
  it('extracts h2 and h3 from a real page', async () => {
    const toc = await getToc('vi', 'estimates/how-it-works');

    expect(toc.length).toBeGreaterThan(0);
    for (const entry of toc) {
      expect([2, 3]).toContain(entry.depth);
      expect(entry.text).not.toMatch(/^#/);
      expect(entry.id).not.toBe('');
    }
  });

  it('produces ids that match what rehype-slug generates', async () => {
    // Both sides use github-slugger, so this pins the contract: if the two ever
    // diverge, every anchor link and the whole scroll-spy rail break silently.
    const toc = await getToc('vi', 'estimates/how-it-works');
    const slugger = new GithubSlugger();

    for (const entry of toc) {
      slugger.reset();
      expect(entry.id).toBe(slugger.slug(entry.text));
    }
  });

  it('excludes the frontmatter block', async () => {
    const toc = await getToc('vi', 'legal/terms');

    expect(toc.some((entry) => entry.text.includes('title:'))).toBe(false);
  });

  it('returns an empty list for a page that does not exist', async () => {
    expect(await getToc('vi', 'no/such/page')).toEqual([]);
  });
});
