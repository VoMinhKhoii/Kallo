import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import sharp from 'sharp';
import {
  NUTRITION_PHOTO_SYSTEM_PROMPT,
  NUTRITION_PHOTO_USER_MESSAGE,
  normalizeNutritionPhoto,
  rawNutritionPhotoSchema,
} from '@/lib/ai/pipeline/estimator/nutrition-photo/nutrition-photo';
import { toProviderJsonSchema } from '@/lib/ai/prompts/schema';
import { toClaudeSchema } from '@/lib/ai/provider/claude/schema';
import { NutritionLabelOcrError } from '@/lib/domain/nutrition/ocr/error';
import type { ParsedNutritionLabel } from '@/lib/domain/nutrition/ocr/schema';

type Reader = 'card' | 'label' | 'can_estimate';
type Macros = {
  calories: number | null;
  proteinGrams: number | null;
  carbsGrams: number | null;
  fatGrams: number | null;
};
const MACRO_KEYS = [
  'calories',
  'proteinGrams',
  'carbsGrams',
  'fatGrams',
] as const;

interface EvalItem {
  id: string;
  group: string;
  reader: Reader;
  image: string;
  basis: string;
  truth: Macros;
  alt: { basis: string; truth: Macros } | null;
  servingMl: number | null;
  nullMeansAbsent: boolean;
  anyOf?: Macros[];
}

interface ModelConfig {
  id: string;
  model: string;
  effort: 'low' | 'medium' | 'high';
  thinking: 'disabled' | 'between_tools' | 'omit';
  inputPerMTok: number;
  outputPerMTok: number;
}

const MODELS: Record<string, ModelConfig> = {
  haiku: {
    id: 'haiku',
    model: 'claude-haiku-5-5',
    effort: 'medium',
    thinking: 'disabled',
    inputPerMTok: 0.1,
    outputPerMTok: 0.5,
  },
  sonnet: {
    id: 'sonnet',
    model: 'claude-sonnet-5-5',
    effort: 'medium',
    thinking: 'between_tools',
    inputPerMTok: 2,
    outputPerMTok: 10,
  },
  opus: {
    id: 'opus',
    model: 'claude-opus-5-5',
    effort: 'low',
    thinking: 'omit',
    inputPerMTok: 4,
    outputPerMTok: 20,
  },
};

const DATA_ROOT = path.join(os.homedir(), 'Developer/kallo-scan-data');

const MODE = 'unified';

const PHOTO_SCHEMA = toClaudeSchema(
  toProviderJsonSchema(rawNutritionPhotoSchema, { mode: 'slim' })
) as Record<string, unknown>;

function num(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function macrosFrom(obj: Record<string, unknown> | null | undefined): Macros {
  return {
    calories: num(obj?.calories),
    proteinGrams: num(obj?.proteinGrams),
    carbsGrams: num(obj?.carbsGrams),
    fatGrams: num(obj?.fatGrams),
  };
}

function kcalFrom(printed: Record<string, unknown>): number | null {
  const kcal = num(printed.calories);
  if (kcal !== null) return kcal;
  const kj = num(printed.energyKj);
  return kj === null ? null : Math.round((kj / 4.184) * 10) / 10;
}

function truthFrom(printed: Record<string, unknown>): Macros {
  return { ...macrosFrom(printed), calories: kcalFrom(printed) };
}

const CARD_KINDS = new Set([
  'menu_screenshot_mobile',
  'menu_screenshot_desktop',
  'menu_pdf_crop',
  'menu_rendered_card',
  'menu_photo_real',
]);
const LABEL_KINDS = new Set(['label_table', 'label_table_curved']);

async function loadDataset(extra: string[]): Promise<EvalItem[]> {
  const items: EvalItem[] = [];
  const an = path.join(DATA_ROOT, 'an-eval');
  const cards = JSON.parse(
    await readFile(path.join(an, 'macro-card-ocr/ground-truth.json'), 'utf8')
  ) as Array<Record<string, unknown>>;
  for (const c of cards) {
    items.push({
      id: `an-card:${c.id}`,
      group: 'an_card',
      reader: 'card',
      image: path.join(an, 'macro-card-ocr', String(c.imagePath)),
      basis: 'per_serving',
      truth: macrosFrom(c.expected as Record<string, unknown>),
      alt: null,
      servingMl: null,
      nullMeansAbsent: true,
    });
  }
  const curved = JSON.parse(
    await readFile(path.join(an, 'curved/ground-truth.json'), 'utf8')
  ) as {
    singleAngle: Array<Record<string, any>>;
    multiAngle: Array<Record<string, any>>;
  };
  for (const c of curved.singleAngle) {
    items.push({
      id: `an-can:${c.id}`,
      group: 'an_can',
      reader: 'can_estimate',
      image: path.join(an, 'curved', c.imagePath),
      basis: 'per_100ml',
      truth: macrosFrom(c.groundTruth.per100ml),
      alt: null,
      servingMl: num(c.servingMl),
      nullMeansAbsent: true,
    });
  }
  const servingById = new Map(
    curved.singleAngle.map((c) => [String(c.id), num(c.servingMl)])
  );
  for (const c of curved.multiAngle) {
    c.angles.forEach((rel: string, i: number) => {
      items.push({
        id: `an-can:${c.id}#${i + 1}`,
        group: 'an_can_multi',
        reader: 'can_estimate',
        image: path.join(an, 'curved', rel),
        basis: 'per_100ml',
        truth: macrosFrom(c.groundTruth.per100ml),
        alt: null,
        servingMl: servingById.get(String(c.sourceId)) ?? null,
        nullMeansAbsent: true,
      });
    });
  }
  const builtIn = ['restaurants', 'packaged'].map((b) =>
    path.join(DATA_ROOT, b, 'items.jsonl')
  );
  for (const file of [...builtIn, ...extra]) {
    const bucket = path.basename(path.dirname(file));
    const text = await readFile(file, 'utf8').catch((error) => {
      if (extra.includes(file)) throw error;
      return '';
    });
    for (const line of text.split('\n')) {
      if (!line.trim()) continue;
      const r = JSON.parse(line) as Record<string, any>;
      const kind = String(r.kind);
      let reader: Reader | null = null;
      const rows =
        Array.isArray(r.items) && kind === 'menu_photo_real'
          ? (r.items as Array<Record<string, any>>).map((i) =>
              truthFrom(i.printed ?? {})
            )
          : null;
      if (Array.isArray(r.items) && !rows) continue;
      if (CARD_KINDS.has(kind)) reader = 'card';
      else if (LABEL_KINDS.has(kind)) reader = 'label';
      else if (kind === 'can_front_no_table' && r.reference)
        reader = 'can_estimate';
      if (!reader) continue;
      const truth =
        reader === 'can_estimate'
          ? macrosFrom(r.reference)
          : rows
            ? rows[0]
            : truthFrom(r.printed ?? {});
      const origin = typeof r.bucket === 'string' ? r.bucket : bucket;
      const baseGroup = rows ? `${kind}_board` : kind;
      const group = r.augmentedFrom
        ? `${r.legible === false ? 'aug_hard' : 'aug'}:${kind}`
        : bucket === 'restaurants2'
          ? `r2:${baseGroup}`
          : baseGroup;
      items.push({
        id: `${bucket}:${r.id}`,
        group,
        reader,
        image: path.join(DATA_ROOT, r.image),
        basis: reader === 'can_estimate' ? 'per_100ml' : String(r.basis),
        truth,
        alt:
          r.printedAlt && r.altBasis
            ? { basis: String(r.altBasis), truth: truthFrom(r.printedAlt) }
            : null,
        servingMl: num(r.servingMl),
        nullMeansAbsent: origin !== 'packaged',
        ...(rows ? { anyOf: rows } : {}),
      });
    }
  }
  return items;
}

function columnFor(parsed: ParsedNutritionLabel, basis: string): Macros | null {
  const p = parsed as Record<string, any>;
  const col =
    basis === 'per_100g'
      ? p.per100g
      : basis === 'per_100ml'
        ? p.per100ml
        : basis === 'per_serving'
          ? p.perServing
          : basis === 'per_package' || basis === 'per_container'
            ? p.perContainer
            : null;
  return col ? macrosFrom(col) : null;
}

function per100mlFrom(
  parsed: ParsedNutritionLabel,
  servingMl: number | null
): Macros | null {
  const direct = columnFor(parsed, 'per_100ml');
  if (direct) return direct;
  const serving = columnFor(parsed, 'per_serving');
  const portion = serving ?? columnFor(parsed, 'per_container');
  const packMl =
    'netContent' in parsed && parsed.netContent?.unit === 'ml'
      ? parsed.netContent.value
      : null;
  const ml = serving ? servingMl : packMl;
  if (!portion || !ml) return null;
  const f = 100 / ml;
  const scale = (v: number | null) =>
    v === null ? null : Math.round(v * f * 10) / 10;
  return {
    calories: scale(portion.calories),
    proteinGrams: scale(portion.proteinGrams),
    carbsGrams: scale(portion.carbsGrams),
    fatGrams: scale(portion.fatGrams),
  };
}

function readActual(
  item: EvalItem,
  parsed: ParsedNutritionLabel
): Macros | null {
  if (item.reader === 'card') return columnFor(parsed, 'per_serving');
  return (
    columnFor(parsed, item.basis) ??
    (item.alt ? columnFor(parsed, item.alt.basis) : null)
  );
}

function expectedFor(
  item: EvalItem,
  parsed: ParsedNutritionLabel | null
): Macros {
  if (
    item.reader === 'label' &&
    parsed &&
    item.alt &&
    !columnFor(parsed, item.basis) &&
    columnFor(parsed, item.alt.basis)
  ) {
    return item.alt.truth;
  }
  return item.truth;
}

const TOL: Record<(typeof MACRO_KEYS)[number], number> = {
  calories: 2,
  proteinGrams: 0.2,
  carbsGrams: 0.2,
  fatGrams: 0.2,
};

function fieldOk(
  key: (typeof MACRO_KEYS)[number],
  expected: number | null,
  actual: number | null,
  nullMeansAbsent: boolean
): boolean | null {
  if (expected === null) return nullMeansAbsent ? actual === null : null;
  if (actual === null) return false;
  const tol =
    key === 'calories'
      ? Math.max(TOL.calories, Math.abs(expected) * 0.01)
      : TOL[key];
  return Math.abs(expected - actual) <= tol + 1e-9;
}

interface RunRecord {
  itemId: string;
  group: string;
  reader: Reader;
  model: string;
  mode: string;
  status: 'ok' | 'no_label' | 'error';
  error: string | null;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  expected: Macros;
  actual: Macros | null;
  fields: Record<string, boolean | null> | null;
  allMatch: boolean;
  raw: unknown;
}

const client = new Anthropic({ maxRetries: 0 });
const imageCache = new Map<string, string>();

async function prepare(file: string): Promise<string> {
  const hit = imageCache.get(file);
  if (hit) return hit;
  const buf = await sharp(await readFile(file))
    .rotate()
    .resize({
      width: 1280,
      height: 1280,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .jpeg({ quality: 85 })
    .toBuffer();
  const b64 = buf.toString('base64');
  imageCache.set(file, b64);
  return b64;
}

function estimateColumn(parsed: ParsedNutritionLabel): Macros | null {
  return columnFor(parsed, 'per_100ml') ?? columnFor(parsed, 'per_100g');
}

function scoreJson(
  item: EvalItem,
  json: unknown
): { actual: Macros | null; expected: Macros } {
  const parsed = normalizeNutritionPhoto(rawNutritionPhotoSchema.parse(json), {
    allowEstimate: true,
  });
  const estimated = parsed.origin === 'estimate';
  if (item.reader === 'can_estimate') {
    return {
      actual: estimated
        ? estimateColumn(parsed)
        : per100mlFrom(parsed, item.servingMl),
      expected: item.truth,
    };
  }
  if (estimated) return { actual: null, expected: item.truth };
  const actual =
    item.reader === 'card'
      ? (columnFor(parsed, 'per_serving') ??
        readActual({ ...item, reader: 'label' }, parsed))
      : readActual(item, parsed);
  let expected = expectedFor(item, parsed);
  if (item.anyOf && actual?.calories != null) {
    const kcal = actual.calories;
    expected = item.anyOf.reduce(
      (best, row) =>
        Math.abs((row.calories ?? 1e9) - kcal) <
        Math.abs((best.calories ?? 1e9) - kcal)
          ? row
          : best,
      item.anyOf[0]
    );
  }
  return { actual, expected };
}

function fieldsFor(item: EvalItem, actual: Macros | null, expected: Macros) {
  const fields = Object.fromEntries(
    MACRO_KEYS.map((k) => [
      k,
      actual ? fieldOk(k, expected[k], actual[k], item.nullMeansAbsent) : false,
    ])
  );
  return { fields, allMatch: Object.values(fields).every((v) => v !== false) };
}

async function runOne(item: EvalItem, cfg: ModelConfig): Promise<RunRecord> {
  const t0 = Date.now();
  let inputTokens = 0;
  let outputTokens = 0;
  let raw: unknown = null;
  const base = {
    itemId: item.id,
    group: item.group,
    reader: item.reader,
    model: cfg.id,
    mode: MODE,
  };
  try {
    const data = await prepare(item.image);
    const thinking =
      cfg.thinking === 'omit'
        ? {}
        : {
            thinking: {
              type: cfg.thinking,
            } as Anthropic.Messages.MessageCreateParams['thinking'],
          };
    const message = await client.messages.create(
      {
        model: cfg.model,
        max_tokens: 2048,
        ...thinking,
        system: NUTRITION_PHOTO_SYSTEM_PROMPT,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: { type: 'base64', media_type: 'image/jpeg', data },
              },
              { type: 'text', text: NUTRITION_PHOTO_USER_MESSAGE },
            ],
          },
        ],
        output_config: {
          effort: cfg.effort,
          format: { type: 'json_schema', schema: PHOTO_SCHEMA },
        },
      } as Anthropic.Messages.MessageCreateParamsNonStreaming,
      { signal: AbortSignal.timeout(60_000) }
    );
    inputTokens =
      message.usage.input_tokens +
      (message.usage.cache_read_input_tokens ?? 0) +
      (message.usage.cache_creation_input_tokens ?? 0);
    outputTokens = message.usage.output_tokens;
    const latencyMs = Date.now() - t0;
    const costUsd =
      (inputTokens * cfg.inputPerMTok + outputTokens * cfg.outputPerMTok) / 1e6;
    const text = message.content.find((b) => b.type === 'text');
    if (!text || text.type !== 'text')
      throw new Error(`no text block (${message.stop_reason})`);
    const json = JSON.parse(text.text);
    raw = json;
    const { actual, expected } = scoreJson(item, json);
    const { fields, allMatch } = fieldsFor(item, actual, expected);
    return {
      ...base,
      status: 'ok',
      error: null,
      latencyMs,
      inputTokens,
      outputTokens,
      costUsd,
      expected,
      actual,
      fields,
      allMatch,
      raw,
    };
  } catch (err) {
    const latencyMs = Date.now() - t0;
    const costUsd =
      (inputTokens * cfg.inputPerMTok + outputTokens * cfg.outputPerMTok) / 1e6;
    const noLabel =
      err instanceof NutritionLabelOcrError && err.code === 'no_label_detected';
    return {
      ...base,
      status: noLabel ? 'no_label' : 'error',
      error: err instanceof Error ? err.message.slice(0, 300) : String(err),
      latencyMs,
      inputTokens,
      outputTokens,
      costUsd,
      expected: item.truth,
      actual: null,
      fields: null,
      allMatch: false,
      raw,
    };
  }
}

function pctl(sorted: number[], p: number) {
  if (!sorted.length) return 0;
  return sorted[
    Math.min(
      sorted.length - 1,
      Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)
    )
  ];
}

function summarize(records: RunRecord[]) {
  const rows: Record<string, unknown>[] = [];
  const keys = new Map<string, RunRecord[]>();
  for (const r of records) {
    for (const k of [`${r.model}|${r.group}`, `${r.model}|ALL:${r.reader}`]) {
      if (!keys.has(k)) keys.set(k, []);
      keys.get(k)?.push(r);
    }
  }
  for (const [k, rs] of [...keys.entries()].sort()) {
    const [model, group] = k.split('|');
    const ok = rs.filter((r) => r.status === 'ok');
    const lat = rs.map((r) => r.latencyMs).sort((a, b) => a - b);
    const kcalErr = ok
      .filter((r) => r.actual?.calories != null && r.expected.calories != null)
      .map((r) =>
        Math.abs((r.actual?.calories ?? 0) - (r.expected.calories ?? 0))
      );
    const cost = rs.reduce((s, r) => s + r.costUsd, 0);
    const field = (f: string) => {
      const scored = rs.filter(
        (r) => r.fields === null || r.fields[f] !== null
      );
      return scored.length
        ? Math.round(
            (scored.filter((r) => r.fields?.[f] === true).length /
              scored.length) *
              1000
          ) / 10
        : null;
    };
    rows.push({
      model,
      group,
      n: rs.length,
      allMatchPct:
        Math.round((rs.filter((r) => r.allMatch).length / rs.length) * 1000) /
        10,
      kcalPct: field('calories'),
      proteinPct: field('proteinGrams'),
      carbsPct: field('carbsGrams'),
      fatPct: field('fatGrams'),
      kcalMae: kcalErr.length
        ? Math.round(
            (kcalErr.reduce((a, b) => a + b, 0) / kcalErr.length) * 100
          ) / 100
        : null,
      within5kcalPct: kcalErr.length
        ? Math.round(
            (kcalErr.filter((e) => e <= 5).length / rs.length) * 1000
          ) / 10
        : 0,
      noLabel: rs.filter((r) => r.status === 'no_label').length,
      errors: rs.filter((r) => r.status === 'error').length,
      p50: pctl(lat, 50),
      p95: pctl(lat, 95),
      p99: pctl(lat, 99),
      usdPer1k: Math.round((cost / rs.length) * 1000 * 100) / 100,
      usd: Math.round(cost * 1000) / 1000,
    });
  }
  return rows;
}

function arg(name: string, fallback?: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
}

function sample<T extends { group: string; id: string }>(
  items: T[],
  perGroup: number,
  seed: string
): T[] {
  const hash = (s: string) => {
    let h = 2166136261;
    for (const ch of s + seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return h >>> 0;
  };
  const byGroup = new Map<string, T[]>();
  for (const it of items)
    byGroup.set(it.group, [...(byGroup.get(it.group) ?? []), it]);
  return [...byGroup.values()].flatMap((g) =>
    g.sort((a, b) => hash(a.id) - hash(b.id)).slice(0, perGroup)
  );
}

async function main() {
  const out = arg(
    'out',
    path.join(DATA_ROOT, 'eval-runs', 'run.jsonl')
  ) as string;
  if (!out.endsWith('.jsonl')) throw new Error('--out must end in .jsonl');
  const models = (arg('models', 'haiku') as string).split(',').map((m) => {
    const cfg = MODELS[m.trim()];
    if (!cfg) throw new Error(`unknown model ${m}`);
    return cfg;
  });
  const budget = Number(arg('budget', '1'));
  const concurrency = Number(arg('concurrency', '4'));
  const groups = arg('groups')?.split(',');
  const perGroup = Number(arg('per-group', '100000'));
  const limit = Number(arg('limit', '100000'));
  const summaryOnly = process.argv.includes('--summary');

  await mkdir(path.dirname(out), { recursive: true });
  const prior: RunRecord[] = (await readFile(out, 'utf8').catch(() => ''))
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l));
  let spent = prior.reduce((s, r) => s + r.costUsd, 0);
  if (process.argv.includes('--rescore')) {
    const all = await loadDataset(arg('items')?.split(',') ?? []);
    const byId = new Map(all.map((i) => [i.id, i]));
    const rescored = prior.map((r) => {
      const item = byId.get(r.itemId);
      if (!item || r.raw == null || r.mode !== MODE) return r;
      try {
        const { actual, expected } = scoreJson(item, r.raw);
        return {
          ...r,
          status: 'ok' as const,
          error: null,
          actual,
          expected,
          ...fieldsFor(item, actual, expected),
        };
      } catch (err) {
        const noLabel =
          err instanceof NutritionLabelOcrError &&
          err.code === 'no_label_detected';
        return {
          ...r,
          status: noLabel ? ('no_label' as const) : ('error' as const),
          error: err instanceof Error ? err.message.slice(0, 300) : String(err),
          actual: null,
          fields: null,
          allMatch: false,
        };
      }
    });
    await writeFile(
      out,
      `${rescored.map((r) => JSON.stringify(r)).join('\n')}\n`
    );
    await writeFile(
      out.replace(/\.jsonl$/, '.summary.json'),
      JSON.stringify(summarize(rescored), null, 2)
    );
    console.log(`rescored ${rescored.length} records`);
    return;
  }
  if (summaryOnly) {
    console.table(summarize(prior));
    console.log(`spent so far: $${spent.toFixed(3)}`);
    return;
  }

  let items = await loadDataset(arg('items')?.split(',') ?? []);
  if (groups) items = items.filter((i) => groups.includes(i.group));
  const ids = arg('ids')?.split(',');
  if (ids) items = items.filter((i) => ids.includes(i.id));
  items = sample(items, perGroup, 'scan-eval-v1').slice(0, limit);
  const done = new Set(prior.map((r) => `${r.model}|${r.mode}|${r.itemId}`));
  const queue = models.flatMap((m) =>
    items
      .filter((i) => !done.has(`${m.id}|${MODE}|${i.id}`))
      .map((i) => ({ item: i, cfg: m }))
  );
  console.log(
    `${items.length} items, ${queue.length} calls to make, $${spent.toFixed(3)} already spent, budget $${budget}`
  );

  let next = 0;
  let stopped = false;
  const fresh: RunRecord[] = [];
  async function worker() {
    while (!stopped && next < queue.length) {
      const job = queue[next++];
      if (spent >= budget) {
        stopped = true;
        break;
      }
      const rec = await runOne(job.item, job.cfg);
      spent += rec.costUsd;
      fresh.push(rec);
      await appendFile(out, `${JSON.stringify(rec)}\n`);
      if (fresh.length % 20 === 0 || rec.status === 'error') {
        console.log(
          `[${fresh.length}/${queue.length}] ${rec.model} ${rec.itemId} ${rec.status}${rec.error ? ` ${rec.error}` : ''} ${rec.latencyMs}ms  spent $${spent.toFixed(3)}`
        );
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  if (stopped)
    console.log(`STOPPED at budget: $${spent.toFixed(3)} >= $${budget}`);
  const all = [...prior, ...fresh];
  console.table(summarize(all));
  console.log(`spent: $${spent.toFixed(3)}`);
  await writeFile(
    out.replace(/\.jsonl$/, '.summary.json'),
    JSON.stringify(summarize(all), null, 2)
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
