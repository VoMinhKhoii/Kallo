import { describe, expect, it } from 'vitest';
import { buildIndex } from '../artifact-files';
import { checkParity, sampleQueries } from '../parity';
import { cardData } from './card-data-doubles';

const data = cardData(400, 7);

function input(stored: Uint16Array, textRows = data.textRows) {
  const built = buildIndex(stored);
  return {
    store: { texts: stored, norms: built.norms, textRows },
    prefixes: built.prefixes,
    count: built.count,
    index: built.index,
  };
}

describe('checkParity', () => {
  it('passes when the index matches exact search and every self-check hits its own rows', () => {
    const report = checkParity(input(data.texts), sampleQueries(data.texts));
    expect(report.passed).toBe(true);
    expect(report.selfChecksPassed).toBe(report.selfChecksTotal);
    expect(report.maxSimilarityGap).toBeLessThan(1e-6);
  });

  it('fails when stored vectors do not match the sampled queries', () => {
    const swapped = data.texts.map((h) => ((h & 0xff) << 8) | (h >> 8));
    const report = checkParity(input(swapped), sampleQueries(data.texts));
    expect(report.passed).toBe(false);
  });

  it('fails when row links are missing', () => {
    const report = checkParity(
      input(
        data.texts,
        data.textRows.map(() => [])
      ),
      sampleQueries(data.texts)
    );
    expect(report.passed).toBe(false);
    expect(report.selfChecksPassed).toBe(0);
  });

  it('fails with no samples', () => {
    const report = checkParity(input(data.texts), {
      queries: [],
      selfIndices: [],
    });
    expect(report.passed).toBe(false);
  });
});
