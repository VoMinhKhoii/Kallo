#!/usr/bin/env bun
import postgres from 'postgres';
import { encodeDbUrl } from '@/lib/infra/db/client';
import { buildCardSql } from './card-sql';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
const sql = postgres(encodeDbUrl(process.env.DATABASE_URL), { max: 1 });
try {
  const { sql: text, cards } = buildCardSql();
  await sql.begin((tx) => tx.unsafe(text));
  const [{ n }] = await sql<{ n: number }[]>`
    SELECT count(*)::int AS n FROM food_cards`;
  console.log(`synced ${cards} cards from the file; ${n} in the database`);
} finally {
  await sql.end();
}
