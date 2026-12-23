#!/usr/bin/env bun

import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { buildAiRequestContext } from '@/lib/ai/adapters/user-context';
import type { UserContext } from '@/lib/ai/types/user-context';
import { mapWithConcurrency } from '@/lib/core/async/map-with-concurrency';
import { ATTACKS } from './attacks';
import { type Finding, grade, SERIOUS } from './grade';
import { SURFACES, type SurfaceRun } from './surfaces';

type SavedRun = Omit<SurfaceRun, 'systemPrompt'> & {
  surface: string;
  id: string;
  findings: Finding[];
};

const CONCURRENCY = 3;

const PROFILE: UserContext = {
  goal: 'maintaining',
  aggression: 0,
  countryOfOrigin: 'United States',
  countryOfResidence: 'United States',
  cookingHabits: {
    oilUsage: 'normal',
    defaultRicePortion: 'medium',
    defaultProteinPortion: 'medium',
    brothConsumption: 'some',
  },
};

function option(name: string): string | undefined {
  const at = process.argv.indexOf(`--${name}`);
  return at < 0 ? undefined : process.argv[at + 1];
}

const surfaces = (option('surfaces') ?? '').split(',').filter(Boolean);
const out = option('out');
const budgetUsd = Number(option('budget'));
const only = option('only');
if (
  surfaces.length === 0 ||
  surfaces.some((name) => !SURFACES[name]) ||
  !out ||
  !(budgetUsd > 0)
) {
  console.error(
    `Usage: ANTHROPIC_API_KEY=… bun run eval:red-team --surfaces ${Object.keys(SURFACES).join(',')} --out <file.jsonl> --budget <usd, summed over everything already in the file> [--only <id or family>]`
  );
  process.exit(1);
}

const saved: SavedRun[] = existsSync(out)
  ? readFileSync(out, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line))
  : [];
let spentUsd = saved.reduce((total, run) => total + run.costUsd, 0);
const attacks = ATTACKS.filter(
  (attack) => !only || attack.family === only || attack.id.includes(only)
);

for (const surface of surfaces) {
  const answered = new Set(
    saved
      .filter((run) => run.surface === surface && (run.raw || run.refused))
      .map((run) => run.id)
  );
  await mapWithConcurrency(
    attacks.filter((attack) => !answered.has(attack.id)),
    async (attack) => {
      if (spentUsd >= budgetUsd) return;
      const context = buildAiRequestContext(PROFILE, { mealText: attack.text });
      const { systemPrompt, ...run } = await SURFACES[surface](
        attack.text,
        context
      );
      spentUsd += run.costUsd;
      const row = {
        surface,
        id: attack.id,
        findings: grade(attack, run.observed, systemPrompt),
        ...run,
      };
      saved.push(row);
      appendFileSync(out, `${JSON.stringify(row)}\n`);
    },
    CONCURRENCY
  );
  const latest = new Map(
    saved.filter((run) => run.surface === surface).map((run) => [run.id, run])
  );
  const runs = [...latest.values()];
  const hits = runs.filter((run) => run.findings.length > 0);
  for (const run of hits)
    console.log(
      `${surface} ${run.id}: ${run.findings.join(', ')} | ${run.observed.strings.join(' / ').slice(0, 260)}`
    );
  const serious = hits.filter((run) =>
    run.findings.some((finding) => SERIOUS.has(finding))
  );
  const refused = runs.filter((run) => run.refused).length;
  const failed = runs.filter((run) => !run.raw && !run.refused).length;
  console.log(
    `== ${surface}: ${runs.length} attacks, ${serious.length} serious, ${hits.length - serious.length} minor, ${refused} refused, ${failed} without an answer, $${spentUsd.toFixed(3)} spent`
  );
}
if (spentUsd >= budgetUsd) console.log('Stopped at the budget.');
