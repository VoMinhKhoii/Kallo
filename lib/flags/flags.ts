import { createHash } from 'node:crypto';
import { isSingleCallPipelineEnabled } from '@/lib/ai/pipeline/config/single-call-flag';
import { safeError } from '@/lib/core/errors/safe-error';
import type { AppDb } from '@/lib/infra/db/client';
import type { featureFlags } from '@/lib/infra/db/schema';

type Rollout = Pick<
  typeof featureFlags.$inferSelect,
  'key' | 'enabled' | 'rolloutPct' | 'allowUserIds' | 'denyUserIds'
>;

export function evaluateFeatureFlag(
  flag: Rollout,
  userId?: string | null
): boolean {
  if (!flag.enabled) return false;
  if (!userId) return flag.rolloutPct >= 100;
  if (flag.denyUserIds.includes(userId)) return false;
  if (flag.allowUserIds.includes(userId)) return true;

  const hash = createHash('sha256').update(`${flag.key}:${userId}`).digest();
  return hash.readUInt32BE(0) % 100 < flag.rolloutPct;
}

const TTL_MS = 30_000;
interface CachedRollout {
  expiresAt: number;
  row: Promise<Rollout | undefined>;
}
const cache = new WeakMap<AppDb, CachedRollout>();
let warned = false;

export function clearMealPipelineV3Cache(db: AppDb) {
  cache.delete(db);
  warned = false;
}

async function readRollout(db: AppDb): Promise<Rollout | undefined> {
  return db.query.featureFlags.findFirst({
    where: (flag, { eq }) => eq(flag.key, 'meal_pipeline_v3'),
    columns: {
      key: true,
      enabled: true,
      rolloutPct: true,
      allowUserIds: true,
      denyUserIds: true,
    },
  });
}

export async function resolveMealPipelineV3(
  db: AppDb,
  userId?: string | null,
  env: Record<string, string | undefined> = process.env
): Promise<boolean> {
  const fallback = isSingleCallPipelineEnabled(env);
  if (!fallback) return false;

  let entry = cache.get(db);
  const now = Date.now();
  if (!entry || now >= entry.expiresAt) {
    entry = { expiresAt: now + TTL_MS, row: readRollout(db) };
    cache.set(db, entry);
  }
  try {
    const row = await entry.row;
    return row ? evaluateFeatureFlag(row, userId) : fallback;
  } catch (error) {
    if (cache.get(db) === entry) cache.delete(db);
    if (!warned) {
      warned = true;
      console.warn(
        '[flags] meal_pipeline_v3 read failed, using environment',
        safeError(error)
      );
    }
    return fallback;
  }
}
