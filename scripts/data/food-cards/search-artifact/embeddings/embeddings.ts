import { DIMS } from '@/lib/ai/matching/cards/search-index/search-core.mjs';
import type { ReadOnlySql } from '../connect';
import { EMBEDDING_MODEL } from '../spec';
import {
  createGcsEmbeddingStore,
  EMBEDDING_STORE_POINTER,
  type EmbeddingStore,
} from './gcs-store';
import { type EmbedTextsFn, embedTextsWithGemini } from './gemini-embedder';
import { LEGACY_TABLE_MODEL, seedFromLegacyTable } from './legacy-seed';
import { createLocalEmbeddingStore } from './local-store';

export {
  createGcsEmbeddingStore,
  createLocalEmbeddingStore,
  EMBEDDING_STORE_POINTER,
  type EmbeddingStore,
  type EmbedTextsFn,
};

export async function resolveCardEmbeddings(args: {
  sql: ReadOnlySql;
  store: EmbeddingStore | null;
  texts: string[];
  embedMissing?: EmbedTextsFn;
  embeddingModel?: string;
  log: (message: string, detail?: unknown) => void;
}): Promise<{
  vectors: Uint16Array;
  seededFromDb: number;
  embeddedCount: number;
  persistCache: () => Promise<void>;
}> {
  const {
    sql,
    store,
    texts,
    embedMissing = embedTextsWithGemini,
    embeddingModel = EMBEDDING_MODEL,
    log,
  } = args;

  let entries = new Map<string, Uint16Array>();
  let hasSnapshot = false;
  if (store) {
    const loaded = await store.load(embeddingModel);
    entries = loaded.entries;
    hasSnapshot = loaded.hasSnapshot;
    if (entries.size > 0) {
      log(`loaded ${entries.size} cached embeddings from ${loaded.label}`);
    }
  }

  let missing = texts.filter((t) => !entries.has(t));
  let seededFromDb = 0;
  if (missing.length > 0 && embeddingModel === LEGACY_TABLE_MODEL) {
    seededFromDb = await seedFromLegacyTable(sql, missing, entries);
    if (seededFromDb > 0) {
      log(`seeded ${seededFromDb} embeddings from food_card_texts`);
      missing = texts.filter((t) => !entries.has(t));
    }
  }

  let embeddedCount = 0;
  if (missing.length > 0) {
    log(`embedding ${missing.length} new card string(s)`);
    const fresh = await embedMissing(missing);
    if (fresh.length !== missing.length) {
      throw new Error(
        `embedMissing returned ${fresh.length} vectors for ${missing.length} texts`
      );
    }
    missing.forEach((text, i) => {
      entries.set(text, fresh[i]);
    });
    embeddedCount = missing.length;
  }

  const changed = seededFromDb > 0 || embeddedCount > 0;
  const entriesToSave = () => {
    if (entries.size <= texts.length * 2) return entries;
    const trimmed = new Map<string, Uint16Array>();
    for (const text of texts) {
      const vec = entries.get(text);
      if (vec) trimmed.set(text, vec);
    }
    return trimmed;
  };
  const persistCache = async () => {
    if (!store || (!changed && hasSnapshot)) return;
    await store.save(entriesToSave(), embeddingModel, log);
  };

  const vectors = new Uint16Array(texts.length * DIMS);
  texts.forEach((text, i) => {
    const vec = entries.get(text);
    if (!vec) throw new Error(`missing embedding for card string ${i}`);
    vectors.set(vec, i * DIMS);
  });
  return { vectors, seededFromDb, embeddedCount, persistCache };
}
