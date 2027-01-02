import { sql } from 'drizzle-orm';
import { userProfiles } from '@/lib/infra/db/schema';

export function typedWeight(weightKg: number) {
  const typed = sql`${String(weightKg)}::numeric(5, 2)`;
  return {
    weightKg: String(weightKg),
    weightTypedAt: sql`CASE WHEN ${userProfiles.weightKg} IS DISTINCT FROM ${typed} THEN now() ELSE ${userProfiles.weightTypedAt} END`,
  };
}
