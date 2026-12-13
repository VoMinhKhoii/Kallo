import {
  DIMS,
  exactTopK,
  halfToFloat,
  indexTopK,
  prepareQuery,
  searchTexts,
  stringSimilarity,
} from '@/lib/ai/matching/cards/search-index/search-core.mjs';

type Hit = { id: string; similarity: number };

export interface ParityInput {
  store: { texts: Uint16Array; norms: Float32Array; textRows: string[][] };
  prefixes: Float32Array;
  count: number;
  index: Parameters<typeof indexTopK>[0];
}

export interface SampleQuery {
  vector: number[];
  selfText?: number;
}

export interface ParityReport {
  samples: number;
  minRecall: number;
  meanRecall: number;
  recallAtLeast08: number;
  selfChecksPassed: number;
  selfChecksTotal: number;
  maxSimilarityGap: number;
  passed: boolean;
}

const top = (hits: Hit[], n: number) => hits.slice(0, n).map((h) => h.id);

export function sampleQueries(texts: Uint16Array): SampleQuery[] {
  const count = texts.length / DIMS;
  if (count === 0) return [];
  const selfCount = Math.min(15, count);
  const selfSet = new Set<number>();
  for (let k = 0; k < selfCount; k++) {
    const idx =
      selfCount === 1 ? 0 : Math.floor((k * (count - 1)) / (selfCount - 1));
    selfSet.add(idx);
  }
  const samples: SampleQuery[] = [];
  for (const idx of selfSet) {
    samples.push({
      vector: Array.from({ length: DIMS }, (_, j) =>
        halfToFloat(texts[idx * DIMS + j])
      ),
      selfText: idx,
    });
  }
  const pairCount = Math.min(15, Math.max(0, count - 1));
  for (let k = 0; k < pairCount; k++) {
    const a = Math.floor((k * (count - 1)) / Math.max(1, pairCount));
    const b = Math.min(count - 1, a + 1);
    samples.push({
      vector: Array.from(
        { length: DIMS },
        (_, j) =>
          halfToFloat(texts[a * DIMS + j]) + halfToFloat(texts[b * DIMS + j])
      ),
    });
  }
  return samples;
}

export function checkParity(
  input: ParityInput,
  samples: readonly SampleQuery[]
): ParityReport {
  if (samples.length === 0) {
    return {
      samples: 0,
      minRecall: 0,
      meanRecall: 0,
      recallAtLeast08: 0,
      selfChecksPassed: 0,
      selfChecksTotal: 0,
      maxSimilarityGap: 1,
      passed: false,
    };
  }
  const queries = samples.map((s) => s.vector);
  const viaIndex = searchTexts(
    input.store,
    queries,
    indexTopK(input.index, input.count)
  );
  const exact = searchTexts(
    input.store,
    queries,
    exactTopK(input.prefixes, input.count)
  );

  const stringsOfRow = new Map<string, number[]>();
  input.store.textRows.forEach((rows, i) => {
    for (const id of rows) {
      const list = stringsOfRow.get(id);
      if (list) list.push(i);
      else stringsOfRow.set(id, [i]);
    }
  });

  const recalls: number[] = [];
  let maxGap = 0;
  let selfChecksTotal = 0;
  let selfChecksPassed = 0;

  samples.forEach((sample, q) => {
    const truth = new Set(top(exact[q], 30));
    const ours = top(viaIndex[q], 30);
    recalls.push(
      truth.size === 0
        ? 0
        : ours.filter((id) => truth.has(id)).length / truth.size
    );
    const prepared = prepareQuery(sample.vector);
    for (const h of viaIndex[q].slice(0, 30)) {
      let gap = 1;
      for (const i of stringsOfRow.get(h.id) ?? []) {
        const s = stringSimilarity(input.store, prepared, i);
        gap = Math.min(gap, Math.abs(s - h.similarity));
      }
      maxGap = Math.max(maxGap, gap);
    }
    if (sample.selfText !== undefined) {
      selfChecksTotal++;
      const expectedRows = input.store.textRows[sample.selfText] ?? [];
      if (expectedRows.length > 0) {
        const byId = new Map(viaIndex[q].map((h) => [h.id, h.similarity]));
        const selfSim = stringSimilarity(
          input.store,
          prepared,
          sample.selfText
        );
        const allPresent = expectedRows.every((rowId) => {
          const hitSim = byId.get(rowId);
          return (
            hitSim !== undefined &&
            hitSim >= 0.999 &&
            Math.abs(hitSim - selfSim) <= 1e-4
          );
        });
        if (allPresent) selfChecksPassed++;
      }
    }
  });

  const mean = (xs: number[]) => xs.reduce((a, b) => a + b) / xs.length;
  const report = {
    samples: samples.length,
    minRecall: Math.min(...recalls),
    meanRecall: mean(recalls),
    recallAtLeast08: recalls.filter((r) => r >= 0.8).length / recalls.length,
    selfChecksPassed,
    selfChecksTotal,
    maxSimilarityGap: maxGap,
  };
  return {
    ...report,
    passed:
      samples.length > 0 &&
      viaIndex.every((hits) => hits.length > 0) &&
      report.selfChecksTotal > 0 &&
      report.selfChecksPassed === report.selfChecksTotal &&
      report.meanRecall >= 0.97 &&
      report.recallAtLeast08 >= 0.9 &&
      report.maxSimilarityGap <= 1e-4,
  };
}
