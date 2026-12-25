import { z } from 'zod';
import type { Storage } from '../gcs';
import { ARTIFACT_FORMAT } from '../spec';
import { decodeEmbeddingStore, encodeEmbeddingStore } from './store-codec';

const PREFIX = `f${ARTIFACT_FORMAT}`;
export const EMBEDDING_STORE_POINTER = `${PREFIX}/by-key/embeddings.json`;

const EmbeddingPointerSchema = z.object({
  version: z.literal(1),
  model: z.string().min(1),
  sha256: z.string().min(1),
  count: z.number().int().nonnegative(),
  textsPath: z.string().min(1),
  vectorsPath: z.string().min(1),
});

type EmbeddingPointer = z.infer<typeof EmbeddingPointerSchema>;

export interface LoadedEmbeddingStore {
  entries: Map<string, Uint16Array>;
  hasSnapshot: boolean;
  label: string;
}

export interface EmbeddingStore {
  load(embeddingModel: string): Promise<LoadedEmbeddingStore>;
  save(
    entries: Map<string, Uint16Array>,
    embeddingModel: string,
    log: (message: string, detail?: unknown) => void
  ): Promise<void>;
}

async function downloadBucketState(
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
    entries: decodeEmbeddingStore(textsObj.body, vectorsObj.body),
    pointer,
    generation: found.generation,
  };
}

export function createGcsEmbeddingStore(
  storage: Storage,
  bucket: string
): EmbeddingStore {
  let generation = '0';
  return {
    async load(embeddingModel) {
      const loaded = await downloadBucketState(storage, bucket, embeddingModel);
      generation = loaded.generation;
      return {
        entries: loaded.entries,
        hasSnapshot: loaded.pointer !== null,
        label: 'GCS',
      };
    },
    async save(entries, embeddingModel, log) {
      for (let attempt = 1; attempt <= 2; attempt++) {
        const encoded = encodeEmbeddingStore(entries);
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
        if (ok) {
          log(
            `saved embedding store ${pointer.sha256.slice(0, 12)} (${pointer.count} texts)`
          );
          return;
        }
        const latest = await downloadBucketState(
          storage,
          bucket,
          embeddingModel
        );
        for (const [k, v] of latest.entries) {
          if (!entries.has(k)) entries.set(k, v);
        }
        generation = latest.generation;
      }
      throw new Error(`could not update ${EMBEDDING_STORE_POINTER}`);
    },
  };
}
