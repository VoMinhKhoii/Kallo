import {
  isTypedWeight,
  typedKcals,
  typedWeights,
} from '@/lib/ai/pipeline/grounded/text-checks/typed-amounts';
import { resolveVesselFromToken } from '@/lib/ai/portion/vessel/geometry';

export interface TypedAmountFacts {
  vessel: string | null;
  size: 'small' | 'medium' | 'large' | null;
  count: number | null;
  unitWord: string | null;
  grams: number | null;
  kcal: number | null;
}

const NOTHING_TYPED: TypedAmountFacts = {
  vessel: null,
  size: null,
  count: null,
  unitWord: null,
  grams: null,
  kcal: null,
};

const NUMBER_WORDS: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  twelve: 12,
  half: 0.5,
  một: 1,
  mot: 1,
  hai: 2,
  ba: 3,
  bốn: 4,
  năm: 5,
  nửa: 0.5,
  nua: 0.5,
};

const FRACTION_SIGNS: Record<string, number> = {
  '½': 0.5,
  '¼': 0.25,
  '¾': 0.75,
};

const wholeWords = (alternatives: string) =>
  new RegExp(`(?<!\\p{L})(?:${alternatives})(?!\\p{L})`, 'iu');

const SMALL = wholeWords(
  "small|little|mini|kids?|kid’s|kid's|snack|fun size|dipping|short|bite size|nhỏ|bé"
);
const LARGE = wholeWords(
  'large|big|huge|jumbo|tall|grande|venti|king size|lớn|bự|to|đầy'
);
const MEDIUM = wholeWords('medium|regular|vừa');
const HALF_DOZEN = /half a dozen/i;
const DOZEN = wholeWords('dozen');
const COUPLE = wholeWords('couple');
const MIXED_FRACTION = /(\d+)\s+(\d+)\s*\/\s*(\d+)/;
const FRACTION = /(\d+)\s*\/\s*(\d+)/;
const NUMBER = /(\d+(?:[.,]\d+)?)\s*([½¼¾])?/;
const WORD_BREAK = /[^\p{L}]+/u;
const TOKEN_BREAK = /[^\p{L}\p{N}]+/u;

const NOT_A_UNIT = new Set([
  ...Object.keys(NUMBER_WORDS),
  'of',
  'the',
  'each',
  'and',
  'x',
  'about',
  'around',
  'khoảng',
  'kcal',
  'cal',
  'calories',
  'calo',
  'dozen',
  'couple',
  'small',
  'little',
  'mini',
  'kids',
  'kid',
  'snack',
  'fun',
  'size',
  'dipping',
  'short',
  'bite',
  'large',
  'big',
  'huge',
  'jumbo',
  'tall',
  'grande',
  'venti',
  'king',
  'medium',
  'regular',
  'thick',
  'thin',
  'my',
  'some',
  'with',
  'from',
  'nhỏ',
  'bé',
  'lớn',
  'bự',
  'to',
  'đầy',
  'vừa',
]);

function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();
}

function standsInText(amount: string, mealText: string): boolean {
  const typed = new Set(fold(mealText).split(TOKEN_BREAK));
  return fold(amount)
    .split(TOKEN_BREAK)
    .filter(Boolean)
    .every((token) => typed.has(token));
}

export function readTypedCount(text: string): number | null {
  const lower = text.toLowerCase();
  if (HALF_DOZEN.test(lower)) return 6;
  if (DOZEN.test(lower)) return 12;
  if (COUPLE.test(lower)) return 2;
  const mixed = lower.match(MIXED_FRACTION);
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  const fraction = lower.match(FRACTION);
  if (fraction && Number(fraction[2]) > 0)
    return Number(fraction[1]) / Number(fraction[2]);
  const number = lower.match(NUMBER);
  if (number)
    return (
      Number.parseFloat(number[1].replace(',', '.')) +
      (FRACTION_SIGNS[number[2] ?? ''] ?? 0)
    );
  const sign = lower.match(/[½¼¾]/);
  if (sign) return FRACTION_SIGNS[sign[0]];
  for (const word of lower.split(WORD_BREAK)) {
    if (word in NUMBER_WORDS) return NUMBER_WORDS[word];
  }
  return null;
}

function sizeOf(amount: string): TypedAmountFacts['size'] {
  if (SMALL.test(amount)) return 'small';
  if (LARGE.test(amount)) return 'large';
  return MEDIUM.test(amount) ? 'medium' : null;
}

export function readTypedAmount(
  dish: { amt: string; grams: number },
  mealText: string
): TypedAmountFacts {
  const amount = dish.amt.normalize('NFC').trim();
  if (!amount || !standsInText(amount, mealText)) return NOTHING_TYPED;
  const weights = typedWeights(amount) ?? [];
  const kcals = typedKcals(amount);
  const rest = [...weights, ...kcals]
    .sort((a, b) => b.start - a.start)
    .reduce(
      (text, span) =>
        text.slice(0, span.start) +
        ' '.repeat(span.end - span.start) +
        text.slice(span.end),
      amount
    );
  const words = rest.toLowerCase().split(WORD_BREAK).filter(Boolean);
  const vessel = words.find((word) => resolveVesselFromToken(word)) ?? null;
  const typedAmount = weights.length > 0 || kcals.length > 0;
  const everyWeight = typedWeights(mealText) ?? weights;
  const grams =
    weights.length === 0
      ? null
      : isTypedWeight(dish.grams, everyWeight, mealText)
        ? dish.grams
        : weights[0].grams;
  return {
    vessel,
    size: sizeOf(amount),
    count: typedAmount ? null : readTypedCount(rest),
    unitWord: vessel ?? words.filter((w) => !NOT_A_UNIT.has(w)).at(-1) ?? null,
    grams,
    kcal: kcals[0]?.kcal ?? null,
  };
}
