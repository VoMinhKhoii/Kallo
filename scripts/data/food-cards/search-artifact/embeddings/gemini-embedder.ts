import { GoogleGenAI } from '@google/genai';
import {
  DIMS,
  floatToHalf,
} from '@/lib/ai/matching/cards/search-index/search-core.mjs';
import { EMBEDDING_MODEL } from '../spec';

const MAX_RETRIES = 6;

export type EmbedTextsFn = (texts: string[]) => Promise<Uint16Array[]>;

export async function embedTextsWithGemini(
  texts: string[]
): Promise<Uint16Array[]> {
  if (texts.length === 0) return [];
  const useVertex = process.env.AI_PROVIDER?.trim() === 'vertex';
  if (!useVertex && !process.env.GEMINI_API_KEY) {
    throw new Error(
      `cannot embed ${texts.length} missing card string(s): set AI_PROVIDER=vertex or GEMINI_API_KEY`
    );
  }
  const genai = useVertex
    ? (() => {
        const project = process.env.GOOGLE_CLOUD_PROJECT?.trim();
        const location =
          process.env.GOOGLE_CLOUD_EMBEDDING_LOCATION?.trim() ||
          process.env.GOOGLE_CLOUD_LOCATION?.trim();
        if (!project || !location) {
          throw new Error(
            'AI_PROVIDER=vertex requires GOOGLE_CLOUD_PROJECT and GOOGLE_CLOUD_LOCATION'
          );
        }
        return new GoogleGenAI({ vertexai: true, project, location });
      })()
    : new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

  const batchSize = useVertex ? 100 : 50;
  const parallel = useVertex ? 2 : 1;
  const delayMs = useVertex ? 0 : 35_000;
  const out: Uint16Array[] = new Array(texts.length);

  const embedBatch = async (batch: string[]): Promise<Uint16Array[]> => {
    for (let attempt = 1; ; attempt++) {
      try {
        const response = await genai.models.embedContent({
          model: EMBEDDING_MODEL,
          contents: batch,
          config: { outputDimensionality: DIMS },
        });
        const vecs = (response.embeddings ?? []).map((e) => e.values ?? []);
        if (
          vecs.length !== batch.length ||
          vecs.some((v) => v.length !== DIMS)
        ) {
          throw new Error(
            `got ${vecs.length} embeddings for ${batch.length} texts`
          );
        }
        return vecs.map((v) => Uint16Array.from(v, floatToHalf));
      } catch (err) {
        if (attempt >= MAX_RETRIES) throw err;
        const hint = String(err).match(/retry in ([\d.]+)s/i);
        const waitMs = hint
          ? Math.ceil(Number.parseFloat(hint[1]) * 1000) + 1000
          : (/429|RESOURCE_EXHAUSTED/.test(String(err)) ? 5_000 : 1_000) *
            attempt;
        await new Promise((r) => setTimeout(r, waitMs));
      }
    }
  };

  for (let i = 0; i < texts.length; i += batchSize * parallel) {
    await Promise.all(
      Array.from({ length: parallel }, async (_, j) => {
        const start = i + j * batchSize;
        const batch = texts.slice(start, start + batchSize);
        if (batch.length === 0) return;
        const embedded = await embedBatch(batch);
        embedded.forEach((vec, offset) => {
          out[start + offset] = vec;
        });
      })
    );
    if (delayMs && i + batchSize * parallel < texts.length) {
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  return out;
}
