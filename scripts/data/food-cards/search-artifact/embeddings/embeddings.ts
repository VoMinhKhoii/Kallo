import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import {
  DIMS,
  decodeHalfvecSend,
} from '@/lib/ai/matching/cards/search-index/search-core.mjs';
import type { ReadOnlySql } from '../connect';
import type { Storage } from '../publish';
import { ARTIFACT_FORMAT, EMBEDDING_MODEL } from '../spec';
import type { EmbedTextsFn } from './gemini-embedder';

const PREFIX = `f${ARTIFACT_FORMAT}`;
export const EMBEDDING_STORE_POINTER = `${PREFIX}/by-key/embeddings.json`;
const LEGACY_FULL_SCAN_THRESHOLD = 5_000;
const LEGACY_TABLE_MODEL = 'gemini-embedding-001';

const EmbeddingPointerSchema = z.object({
  version: z.literal(1),
  model: z.string().min(1),
  sha256: z.string().min(1),
  count: z.number().int().nonnegative(),
  textsPath: z.string().min(1),
  vectorsPath: z.string().min(1),
});

const LocalCacheMetaSchema = z.object({
  version: z.literal(1),
  model: z.string().min(1),
});

type EmbeddingPointer = z.infer<typeof EmbeddingPointerSchema>;

const compareCodePoint = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function assertLittleEndian() {
  if (new Uint8Array(new Uint16Array([1]).buffer)[0] !== 1) {
    throw new Error('vectors.f16 is little-endian; this host is not');
  }
}

function decodeStore(
  textsBytes: Buffer,
  vectorBytes: Buffer
): Map<string, Uint16Array> {
  assertLittleEndian();
  const parsed = z
    .array(z.string())
    .parse(JSON.parse(textsBytes.toString('utf8')));
  const aligned =
    vectorBytes.byteOffset % 2 === 0 ? vectorBytes : Buffer.from(vectorBytes);
  const flat = new Uint16Array(
    aligned.buffer,
    aligned.byteOffset,
    aligned.byteLength / 2
  );
  if (flat.length !== parsed.length * DIMS) {
    throw new Error(
      `embedding store mismatch: ${parsed.length} texts vs ${flat.length / DIMS} vectors`
    );
  }
  const map = new Map<string, Uint16Array>();
  for (let i = 0; i < parsed.length; i++) {
    map.set(parsed[i], flat.slice(i * DIMS, (i + 1) * DIMS));
  }
  return map;
}

function encodeStore(entries: Map<string, Uint16Array>) {
  assertLittleEndian();
  const keys = [...entries.keys()].sort(compareCodePoint);
  const flat = new Uint16Array(keys.length * DIMS);
  keys.forEach((key, i) => {
    const vec = entries.get(key);
    if (!vec || vec.length !== DIMS) {
      throw new Error(`invalid vector length for card text ${i}`);
    }
    flat.set(vec, i * DIMS);
  });
  const textsBytes = Buffer.from(JSON.stringify(keys), 'utf8');
  const vectorBytes = Buffer.from(
    flat.buffer,
    flat.byteOffset,
    flat.byteLength
  );
  const sha256 = createHash('sha256')
    .update(textsBytes)
    .update(vectorBytes)
    .digest('hex');
  return { textsBytes, vectorBytes, sha256, count: keys.length };
}

async function loadFromBucket(
  storage: Storage,
  bucket: string,
  embeddingModel: string
) {
  const found = await storage.download(bucket, EMBEDDING_STORE_POINTER);
  if (!found) {
    return {
      entries: new Map<string, Uint16Array>(),
      pointer: null as EmbeddingPointer | null,
      generation: '0',
    };
  }
  const pointer = EmbeddingPointerSchema.parse(
    JSON.parse(found.body.toString('utf8'))
  );
  if (pointer.model !== embeddingModel) {
    return {
      entries: new Map<string, Uint16Array>(),
      pointer,
      generation: found.generation,
    };
  }
  const [textsObj, vectorsObj] = await Promise.all([
    storage.download(bucket, pointer.textsPath),
    storage.download(bucket, pointer.vectorsPath),
  ]);
  if (!textsObj || !vectorsObj) {
    throw new Error(
      `embedding store pointer ${pointer.sha256} references missing object(s)`
    );
  }
  return {
    entries: decodeStore(textsObj.body, vectorsObj.body),
    pointer,
    generation: found.generation,
  };
}

function loadFromLocalDir(
  localCacheDir: string,
  embeddingModel: string
): Map<string, Uint16Array> {
  const metaFile = join(localCacheDir, 'meta.json');
  const textsFile = join(localCacheDir, 'texts.json');
  const vectorsFile = join(localCacheDir, 'vectors.f16');
  if (
    !existsSync(metaFile) ||
    !existsSync(textsFile) ||
    !existsSync(vectorsFile)
  ) {
    return new Map();
  }
  const parsedMeta = LocalCacheMetaSchema.safeParse(
    JSON.parse(readFileSync(metaFile, 'utf8'))
  );
  if (!parsedMeta.success || parsedMeta.data.model !== embeddingModel) {
    return new Map();
  }
  return decodeStore(readFileSync(textsFile), readFileSync(vectorsFile));
}

function saveToLocalDir(
  localCacheDir: string,
  embeddingModel: string,
  textsBytes: Buffer,
  vectorBytes: Buffer
) {
  mkdirSync(localCacheDir, { recursive: true });
  writeFileSync(
    join(localCacheDir, 'meta.json'),
    JSON.stringify({ version: 1, model: embeddingModel })
  );
  writeFileSync(join(localCacheDir, 'texts.json'), textsBytes);
  writeFileSync(join(localCacheDir, 'vectors.f16'), vectorBytes);
}

async function seedFromLegacyTable(
  sql: ReadOnlySql,
  missing: string[],
  entries: Map<string, Uint16Array>
): Promise<number> {
  if (missing.length === 0) return 0;
  return sql.begin('read only', async (tx) => {
    const [table] = await tx.unsafe<{ present: boolean }[]>(
      "SELECT to_regclass('public.food_card_texts') IS NOT NULL AS present"
    );
    if (!table?.present) return 0;
    const needed = new Set(missing);
    const rows =
      missing.length > LEGACY_FULL_SCAN_THRESHOLD
        ? await tx.unsafe<{ text: string; b: Uint8Array }[]>(
            `SELECT text, halfvec_send(embedding) AS b
             FROM food_card_texts
             WHERE embedding IS NOT NULL`
          )
        : await tx.unsafe<{ text: string; b: Uint8Array }[]>(
            `SELECT text, halfvec_send(embedding) AS b
             FROM food_card_texts
             WHERE embedding IS NOT NULL AND text = ANY($1::text[])`,
            [missing]
          );
    let loaded = 0;
    for (const row of rows) {
      if (!needed.has(row.text)) continue;
      entries.set(row.text, decodeHalfvecSend(row.b));
      loaded++;
    }
    return loaded;
  });
}

async function persistToBucket(args: {
  storage: Storage;
  bucket: string;
  entries: Map<string, Uint16Array>;
  generation: string;
  embeddingModel: string;
}): Promise<EmbeddingPointer> {
  const { storage, bucket, entries, embeddingModel } = args;
  let generation = args.generation;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const encoded = encodeStore(entries);
    const textsPath = `${PREFIX}/embeddings/${encoded.sha256}/texts.json`;
    const vectorsPath = `${PREFIX}/embeddings/${encoded.sha256}/vectors.f16`;
    await storage.createImmutable(
      bucket,
      textsPath,
      encoded.textsBytes,
      'application/json'
    );
    await storage.createImmutable(bucket, vectorsPath, encoded.vectorBytes);
    const pointer: EmbeddingPointer = {
      version: 1,
      model: embeddingModel,
      sha256: encoded.sha256,
      count: encoded.count,
      textsPath,
      vectorsPath,
    };
    const ok = await storage.upload(
      bucket,
      EMBEDDING_STORE_POINTER,
      Buffer.from(JSON.stringify(pointer), 'utf8'),
      generation,
      'application/json'
    );
    if (ok) return pointer;
    const latest = await loadFromBucket(storage, bucket, embeddingModel);
    for (const [k, v] of latest.entries) {
      if (!entries.has(k)) entries.set(k, v);
    }
    generation = latest.generation;
  }
  throw new Error(`could not update ${EMBEDDING_STORE_POINTER}`);
}

export async function resolveCardEmbeddings(args: {
  sql: ReadOnlySql;
  storage: Storage;
  bucket: string | null;
  dryRun: boolean;
  localCacheDir?: string;
  texts: string[];
  embedMissing: EmbedTextsFn;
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
    storage,
    bucket,
    dryRun,
    localCacheDir,
    texts,
    embedMissing,
    embeddingModel = EMBEDDING_MODEL,
    log,
  } = args;
  let entries = new Map<string, Uint16Array>();
  let generation = '0';
  let bucketHasPointer = false;

  if (bucket && !dryRun) {
    const loaded = await loadFromBucket(storage, bucket, embeddingModel);
    entries = loaded.entries;
    generation = loaded.generation;
    bucketHasPointer = loaded.pointer !== null;
    if (entries.size > 0) {
      log(`loaded ${entries.size} cached embeddings from GCS`);
    }
  } else if (localCacheDir) {
    entries = loadFromLocalDir(localCacheDir, embeddingModel);
    if (entries.size > 0) {
      log(`loaded ${entries.size} cached embeddings from ${localCacheDir}`);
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
    if (bucket && !dryRun && (changed || !bucketHasPointer)) {
      const pointer = await persistToBucket({
        storage,
        bucket,
        entries: entriesToSave(),
        generation,
        embeddingModel,
      });
      log(
        `saved embedding store ${pointer.sha256.slice(0, 12)} (${pointer.count} texts)`
      );
    } else if (localCacheDir && changed) {
      const encoded = encodeStore(entriesToSave());
      saveToLocalDir(
        localCacheDir,
        embeddingModel,
        encoded.textsBytes,
        encoded.vectorBytes
      );
      log(`saved local embedding cache (${encoded.count} texts)`);
    }
  };

  const vectors = new Uint16Array(texts.length * DIMS);
  texts.forEach((text, i) => {
    const vec = entries.get(text);
    if (!vec) throw new Error(`missing embedding for card string ${i}`);
    vectors.set(vec, i * DIMS);
  });
  return { vectors, seededFromDb, embeddedCount, persistCache };
}
