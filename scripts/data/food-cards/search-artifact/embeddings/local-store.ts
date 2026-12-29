import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import type { EmbeddingStore } from './gcs-store';
import { decodeEmbeddingStore, encodeEmbeddingStore } from './store-codec';

const LocalCacheMetaSchema = z.object({
  version: z.literal(1),
  model: z.string().min(1),
});

export function createLocalEmbeddingStore(
  localCacheDir: string
): EmbeddingStore {
  return {
    async load(embeddingModel) {
      const metaFile = join(localCacheDir, 'meta.json');
      const textsFile = join(localCacheDir, 'texts.json');
      const vectorsFile = join(localCacheDir, 'vectors.f16');
      if (
        !existsSync(metaFile) ||
        !existsSync(textsFile) ||
        !existsSync(vectorsFile)
      ) {
        return {
          entries: new Map(),
          hasSnapshot: false,
          label: localCacheDir,
        };
      }
      const parsedMeta = LocalCacheMetaSchema.safeParse(
        JSON.parse(readFileSync(metaFile, 'utf8'))
      );
      if (!parsedMeta.success || parsedMeta.data.model !== embeddingModel) {
        return {
          entries: new Map(),
          hasSnapshot: false,
          label: localCacheDir,
        };
      }
      return {
        entries: decodeEmbeddingStore(
          readFileSync(textsFile),
          readFileSync(vectorsFile)
        ),
        hasSnapshot: true,
        label: localCacheDir,
      };
    },
    async save(entries, embeddingModel, log) {
      const encoded = encodeEmbeddingStore(entries);
      mkdirSync(localCacheDir, { recursive: true });
      writeFileSync(
        join(localCacheDir, 'meta.json'),
        JSON.stringify({ version: 1, model: embeddingModel })
      );
      writeFileSync(join(localCacheDir, 'texts.json'), encoded.textsBytes);
      writeFileSync(join(localCacheDir, 'vectors.f16'), encoded.vectorBytes);
      log(`saved local embedding cache (${encoded.count} texts)`);
    },
  };
}
