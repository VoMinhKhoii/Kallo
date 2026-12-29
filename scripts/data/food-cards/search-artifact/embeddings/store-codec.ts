import { createHash } from 'node:crypto';
import { z } from 'zod';
import { DIMS } from '@/lib/ai/matching/cards/search-index/search-core.mjs';
import { compareCodePoint } from '../fingerprint';

function assertLittleEndian() {
  if (new Uint8Array(new Uint16Array([1]).buffer)[0] !== 1) {
    throw new Error('vectors.f16 is little-endian; this host is not');
  }
}

export function decodeEmbeddingStore(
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

export function encodeEmbeddingStore(entries: Map<string, Uint16Array>) {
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
