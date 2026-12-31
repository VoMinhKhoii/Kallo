import { randomUUID } from 'node:crypto';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { expect, it } from 'vitest';
import { setMealShareVisibility } from '@/lib/actions/visibility/meal-visibility';
import { canViewShare } from '@/lib/domain/social/shares/share-visibility';
import { encodeDbUrl } from '@/lib/infra/db/client';
import * as schema from '@/lib/infra/db/schema';

const url = process.env.DATABASE_URL;

it.skipIf(!url)(
  'only the author can hide a meal from both friends and group members while keeping the log',
  async () => {
    if (!url) throw new Error('DATABASE_URL required');
    const sql = postgres(encodeDbUrl(url), { max: 1, prepare: false });
    const db = drizzle(sql, { schema });
    const [owner, friend, peer] = [
      randomUUID(),
      randomUUID(),
      randomUUID(),
    ].sort();
    const mealId = randomUUID();
    const group = randomUUID();
    try {
      await sql`INSERT INTO auth.users(id) VALUES (${owner}), (${friend}), (${peer})`;
      await sql`INSERT INTO public.friendships(user_low,user_high,status,requested_by)
               VALUES(${owner},${friend},'accepted',${owner})`;
      await sql`INSERT INTO public.chat_groups(id,kind,name,created_by)
               VALUES(${group},'group','Lunch club',${owner})`;
      await sql`INSERT INTO public.chat_group_members(group_id,user_id,role)
               VALUES(${group},${owner},'owner'),(${group},${peer},'member')`;
      await sql`INSERT INTO public.meals(id,user_id,raw_input)
               VALUES(${mealId},${owner},'Rice and tofu')`;
      const { shareId } = await setMealShareVisibility(
        owner,
        { mealId, visibility: 'circle' },
        db
      );
      const hide = (userId: string) =>
        setMealShareVisibility(userId, { mealId, visibility: 'private' }, db);
      const visible = () =>
        Promise.all(
          [friend, peer].map((viewer) => canViewShare(viewer, shareId, db))
        );
      await expect(hide(peer)).rejects.toMatchObject({ status: 404 });
      expect(await visible()).toEqual([true, true]);
      await expect(hide(owner)).resolves.toEqual({
        mealId,
        shareId,
        visibility: 'private',
      });
      expect(await visible()).toEqual([false, false]);
      expect(
        await sql`SELECT raw_input FROM public.meals WHERE id=${mealId} AND user_id=${owner}`
      ).toEqual([{ raw_input: 'Rice and tofu' }]);
      await expect(hide(owner)).resolves.toMatchObject({
        shareId,
        visibility: 'private',
      });
      expect(await visible()).toEqual([false, false]);
    } finally {
      await sql`DELETE FROM auth.users WHERE id IN (${owner},${friend},${peer})`;
      await sql.end({ timeout: 5 });
    }
  }
);
