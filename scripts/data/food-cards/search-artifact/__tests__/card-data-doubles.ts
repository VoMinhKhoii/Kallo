import { createHash } from 'node:crypto';
import { vi } from 'vitest';
import type { CardTextSourceRow } from '@/lib/ai/matching/cards/catalog-sql';
import {
  DIMS,
  floatToHalf,
} from '@/lib/ai/matching/cards/search-index/search-core.mjs';
import type { ReadOnlySql } from '../connect';
import type { EmbedTextsFn } from '../embeddings/gemini-embedder';
import type { Storage } from '../publish';

export function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export interface CardData {
  texts: Uint16Array;
  textStrings: string[];
  textRows: string[][];
  cardRows: CardTextSourceRow[];
  vectorByText: Map<string, Uint16Array>;
}

export function cardData(count: number, seed = 11): CardData {
  const next = rng(seed);
  const cardRows: CardTextSourceRow[] = Array.from(
    { length: count },
    (_, i) => {
      const id = `row_${String(i).padStart(4, '0')}`;
      const label = `text_${String(i).padStart(4, '0')}`;
      return {
        id,
        name_en: label,
        name_primary: label,
        food: label,
        card: label,
        aliases_en: i % 7 === 0 ? [`shared_${i % 3}`] : [],
        names_vi: [],
      };
    }
  );
  const textStrings: string[] = [];
  const textRows: string[][] = [];
  const byText = new Map<string, Set<string>>();
  for (const row of cardRows) {
    for (const s of [row.name_en, ...(row.aliases_en ?? [])]) {
      if (!s) continue;
      let ids = byText.get(s);
      if (!ids) {
        ids = new Set();
        byText.set(s, ids);
      }
      ids.add(row.id);
    }
  }
  const sorted = [...byText.keys()].sort((a, b) =>
    a < b ? -1 : a > b ? 1 : 0
  );
  const texts = new Uint16Array(sorted.length * DIMS);
  const vectorByText = new Map<string, Uint16Array>();
  sorted.forEach((s, i) => {
    textStrings.push(s);
    textRows.push([...(byText.get(s) ?? [])].sort());
    const vec = new Uint16Array(DIMS);
    for (let j = 0; j < DIMS; j++) vec[j] = floatToHalf(next() * 2 - 1);
    texts.set(vec, i * DIMS);
    vectorByText.set(s, vec);
  });
  return { texts, textStrings, textRows, cardRows, vectorByText };
}

function halfvecSend(vec: Uint16Array): Uint8Array {
  const bytes = new Uint8Array(4 + 2 * DIMS);
  const view = new DataView(bytes.buffer);
  view.setInt16(0, DIMS);
  for (let j = 0; j < DIMS; j++) view.setUint16(4 + 2 * j, vec[j]);
  return bytes;
}

export function fakeDatabase(
  data: CardData,
  opts: {
    legacyTablePresent?: boolean;
    cardRowsCount?: number;
  } = {}
) {
  const modes: string[] = [];
  const legacyPresent = opts.legacyTablePresent ?? false;
  const cardRowsCount = opts.cardRowsCount ?? data.cardRows.length;
  const unsafe = vi.fn(async (query: string, params?: unknown[]) => {
    if (query.includes("E'\\n' ORDER BY q.id"))
      return [{ md5: 'catalog-md5', n: '1' }];
    if (query.includes("E'\\n' ORDER BY c.id"))
      return [{ md5: 'cards-md5', n: String(cardRowsCount) }];
    if (query.includes('ORDER BY c.food_composition_id')) return data.cardRows;
    if (query.includes('to_regclass')) return [{ present: legacyPresent }];
    if (query.includes('halfvec_send(embedding)')) {
      const requested = (params?.[0] as string[]) ?? [];
      return requested
        .filter((t) => data.vectorByText.has(t))
        .map((text) => ({
          text,
          b: halfvecSend(data.vectorByText.get(text) as Uint16Array),
        }));
    }
    if (query.includes('FROM vietnamese_food_composition v'))
      return [
        {
          id: 'row_0000',
          source_code: 'USDA_SR',
          state: 'raw',
          name_en: 'Beef',
          name_primary: 'Bò',
          food: 'beef',
          aliases_en: null,
          names_vi: null,
          part_cut: null,
          form_processing: null,
          cooking_method: null,
          fat_level: null,
          brand: null,
        },
      ];
    throw new Error(`unexpected query: ${query.slice(0, 80)}`);
  });
  const sql = {
    unsafe: () => {
      throw new Error('query outside a transaction');
    },
    begin: vi.fn(async (mode: string, fn: (tx: unknown) => unknown) => {
      modes.push(mode);
      return fn({ unsafe });
    }),
  } as unknown as ReadOnlySql;
  return { sql, modes, unsafe };
}

export function fakeEmbedder(data: CardData): EmbedTextsFn {
  return vi.fn(async (texts: string[]) =>
    texts.map((t) => {
      const vec = data.vectorByText.get(t);
      if (!vec) throw new Error(`no synthetic vector for ${t}`);
      return vec;
    })
  );
}

interface StoredObject {
  body: Buffer;
  generation: number;
}

export function memoryBucket() {
  const objects = new Map<string, StoredObject>();
  let nextGeneration = 1000;
  const writes: string[] = [];
  const put = (name: string, body: Uint8Array) => {
    objects.set(name, {
      body: Buffer.from(body),
      generation: nextGeneration++,
    });
  };
  const storage: Storage = {
    download: async (_bucket, name) => {
      const found = objects.get(name);
      return found
        ? { body: found.body, generation: String(found.generation) }
        : null;
    },
    upload: async (_bucket, name, body, ifGenerationMatch) => {
      const current = objects.get(name);
      const matches =
        ifGenerationMatch === '0'
          ? !current
          : current?.generation === Number(ifGenerationMatch);
      if (!matches) return false;
      put(name, body);
      writes.push(name);
      return true;
    },
    createImmutable: async (_bucket, name, body) => {
      const current = objects.get(name);
      if (current) {
        const same =
          createHash('md5').update(body).digest('hex') ===
          createHash('md5').update(current.body).digest('hex');
        if (!same) throw new Error(`${name} exists with other contents`);
        return;
      }
      put(name, body);
      writes.push(name);
    },
  };
  return { storage, objects, writes, put };
}
