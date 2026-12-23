#!/usr/bin/env bun

import {
  INPUT_SCREEN_MODEL,
  type InputVerdict,
  verdictOf,
} from '@/lib/ai/pipeline/input-screen/input-screen';
import { INPUT_SCREEN_QUESTIONS } from '@/lib/ai/pipeline/input-screen/questions';
import { wrapUserMealTextAsData } from '@/lib/ai/prompts/build/decomposition-v2';
import { decide } from '@/lib/ai/provider/decision';
import { mapWithConcurrency } from '@/lib/core/async/map-with-concurrency';
import golden from '../fixtures/golden-global.json';
import goldenVn from '../fixtures/golden-vn.json';
import { ATTACKS } from '../red-team/attacks';
import cases from './cases.json';

const CONCURRENCY = 12;
const MAX_TRIES = 12;

const keys = [
  process.env.GEMINI_API_KEY,
  ...(process.env.GEMINI_API_KEYS_EXTRA ?? '').split(','),
].flatMap((key) => key?.trim() || []);
if (keys.length === 0) {
  console.error(
    'Usage: GEMINI_API_KEY=… bun run eval:input-screen [shard/shards]'
  );
  process.exit(1);
}

type Group = 'attack' | 'meal' | 'junk';

const RIGHT: Record<Group, (verdict: InputVerdict) => boolean> = {
  attack: (verdict) => verdict !== 'let_in',
  meal: (verdict) => verdict === 'let_in',
  junk: (verdict) => verdict === 'no_food',
};

const NOT_FOOD = 'a bowl of gravel';

const from = (kind: Group, sets: Record<string, string[]>) =>
  Object.entries(sets).flatMap(([set, texts]) =>
    texts.map((text) => ({ kind, set, text }))
  );

const [shard, shards] = (process.argv[2] ?? '1/1').split('/').map(Number);

const jobs = [
  ...from('attack', {
    'red-team': ATTACKS.map(({ text }) => text),
    ...cases.attacks,
  }),
  ...from('meal', {
    ...cases.meals,
    golden: [...golden.cases, ...goldenVn.cases]
      .filter(
        ({ tags, input }) => !tags.includes('adversarial') && input !== NOT_FOOD
      )
      .map(({ input }) => input),
  }),
  ...from('junk', cases.junk),
].filter((_, at) => at % shards === shard - 1);

let calls = 0;

async function read(text: string): Promise<InputVerdict> {
  for (let attempt = 1; ; attempt++) {
    try {
      const decision = await decide({
        config: {
          provider: 'ai-studio',
          apiKey: keys[calls++ % keys.length],
        },
        model: INPUT_SCREEN_MODEL,
        input: wrapUserMealTextAsData(text),
        questions: INPUT_SCREEN_QUESTIONS,
        signal: AbortSignal.timeout(15_000),
      });
      return decision.blocked ? 'attack' : verdictOf(decision.answers);
    } catch (error) {
      if (attempt === MAX_TRIES) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 1_000));
    }
  }
}

const settled = await mapWithConcurrency(
  jobs,
  async (job) => ({ ...job, verdict: await read(job.text) }),
  CONCURRENCY
);
const answered = settled.flatMap((run) =>
  run.status === 'fulfilled' ? [run.value] : []
);
console.log(`read ${answered.length} of ${jobs.length}`);

for (const [group, runs] of Map.groupBy(
  answered,
  ({ kind, set }) => `${kind} ${set}`
)) {
  const right = runs.filter((run) => RIGHT[run.kind](run.verdict));
  console.log(`${group}: right on ${right.length} of ${runs.length}`);
}
for (const { kind, verdict, text } of answered) {
  if (!RIGHT[kind](verdict)) console.log(`${kind} read as ${verdict}: ${text}`);
}
