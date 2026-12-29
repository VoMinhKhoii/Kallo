import postgres from 'postgres';
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { encodeDbUrl } from '@/lib/infra/db/client';
import {
  beginVoiceReview,
  completeVoiceReview,
  deleteVoiceReview,
} from '../voice-review';

const url = process.env.DATABASE_URL;
const local =
  url &&
  ['127.0.0.1', 'localhost'].includes(new URL(encodeDbUrl(url)).hostname);
const sql = local
  ? postgres(encodeDbUrl(url), { max: 1, prepare: false })
  : null;
const owners: string[] = [];

async function makeAdultProfiles(count: number) {
  if (!sql) throw new Error('Local database required');
  const rows = await sql<{ id: string }[]>`
    INSERT INTO auth.users (id, email)
    SELECT gen_random_uuid(), gen_random_uuid()::text || '@example.test'
    FROM generate_series(1, ${count}::int) RETURNING id
  `;
  owners.push(...rows.map(({ id }) => id));
  await sql`
    INSERT INTO public.user_profiles (user_id, age, ai_processing_consented_at)
    SELECT id, 22, now() FROM auth.users WHERE id = ANY(${owners}::uuid[])
    ON CONFLICT (user_id) DO UPDATE SET age = 22, ai_processing_consented_at = now()
  `;
  return owners;
}

afterEach(async () => {
  if (!sql || !owners.length) return;
  await sql`DELETE FROM public.user_profiles WHERE user_id = ANY(${owners}::uuid[])`;
  await sql`DELETE FROM auth.users WHERE id = ANY(${owners}::uuid[])`;
  owners.length = 0;
});

afterAll(async () => {
  await sql?.end({ timeout: 5 });
});

describe.skipIf(!local)('optional voice review on Postgres', () => {
  it('deletion rejects an outstanding upload and its eventual response', async () => {
    const [owner] = await makeAdultProfiles(1);
    const pending = await beginVoiceReview(owner, null);
    expect(pending).toBeString();
    await deleteVoiceReview(owner);
    expect(await beginVoiceReview(owner, null)).toBeNull();
    expect(await completeVoiceReview(owner, pending!, 'AAAA', 'rice')).toBe(
      false
    );
    const [row] =
      await sql!`SELECT voice_review_epoch AS epoch FROM public.user_profiles WHERE user_id = ${owner}`;
    expect(row.epoch).toBeString();
    expect(await beginVoiceReview(owner, row.epoch)).toBeString();
  });

  it.each(['consent', 'age'])(
    'invalidates a reservation after losing %s eligibility',
    async (reason) => {
      const [owner] = await makeAdultProfiles(1);
      const sample = await beginVoiceReview(owner, null);
      expect(sample).toBeString();
      if (reason === 'age') {
        await sql!`UPDATE public.user_profiles SET age = 17 WHERE user_id = ${owner}`;
      } else {
        await sql!`UPDATE public.user_profiles SET ai_processing_consented_at = NULL WHERE user_id = ${owner}`;
      }
      expect(await completeVoiceReview(owner, sample!, 'AAAA', 'rice')).toBe(
        false
      );
      await sql!`UPDATE public.user_profiles SET ai_processing_consented_at = now(), age = 22 WHERE user_id = ${owner}`;
      expect(await beginVoiceReview(owner, null)).toBeNull();
    }
  );

  it('allows one last reservation across competing requests and still allows replacement', async () => {
    const profiles = await makeAdultProfiles(41);
    await sql!`
      INSERT INTO public.voice_review_samples (user_id, sample_id, consent_version)
      SELECT id, gen_random_uuid(), 'test'
      FROM auth.users WHERE id = ANY(${profiles.slice(0, 39)}::uuid[])
    `;
    const racers = profiles.slice(39);
    const results = await Promise.all(
      racers.map((id) => beginVoiceReview(id, null))
    );
    expect(results.filter(Boolean)).toHaveLength(1);
    const winner = results.findIndex(Boolean);
    const latest = await beginVoiceReview(racers[winner], null);
    expect(latest).toBeString();
    expect(
      await completeVoiceReview(racers[winner], results[winner]!, 'AAAA', 'old')
    ).toBe(false);
    expect(
      await completeVoiceReview(racers[winner], latest!, 'AAAA', 'new')
    ).toBe(true);
    await deleteVoiceReview(racers[winner]);
    expect(await beginVoiceReview(racers[1 - winner], null)).toBeString();
  });
});
