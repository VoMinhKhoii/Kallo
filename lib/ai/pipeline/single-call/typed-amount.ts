import {
  isTypedAmount,
  near,
  typedKcals,
  typedWeights,
  wordsOf,
} from '@/lib/ai/pipeline/grounded/text-checks/typed-amounts';
import { resolveVesselFromToken } from '@/lib/ai/portion/vessel/geometry';
import { fold } from '@/lib/core/text/fold';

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
  'large|big|huge|jumbo|tall|grande|venti|king size|lớn|bự|đầy'
);
const BIG_IN_VIETNAMESE = wholeWords('to');
const NUMBER_RANGE = /\d\s+to\s+\d/i;
const OUNCES = /(?<!\p{L})(?:oz|ounces?)(?!\p{L})/iu;
const FLUID_OUNCE_PER_OUNCE = 29.57 / 28.35;
const MODEL_ADJUSTED_TYPED_WEIGHT = 0.15;
const RANGE = /\d\s*(?:-|–|to|đến)\s*\d/iu;
const RANGE_CONNECTOR_AT_END = /(?:-|–|(?<!\p{L})to|(?<!\p{L})đến)$/iu;
const COUNT_THEN_TO =
  /^\s*(?:\d+(?:[.,]\d+)?|\d+\s*\/\s*\d+|[½¼¾]|nửa|nua|một|mot|hai|ba)\s+to\s*$/iu;
const MEDIUM = wholeWords('medium|regular|vừa');
const HALF_DOZEN = /half a dozen/i;
const DOZEN = wholeWords('dozen');
const COUPLE = wholeWords('couple');
const MIXED_FRACTION = /(\d+)\s+(\d+)\s*\/\s*(\d+)/;
const FRACTION = /(\d+)\s*\/\s*(\d+)/;
const NUMBER = /(\d+(?:[.,]\d+)?)\s*([½¼¾])?/;
const WORD_BREAK = /[^\p{L}]+/u;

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

function standsInText(amount: string, mealText: string): boolean {
  const left = new Map<string, number>();
  for (const word of wordsOf(mealText))
    left.set(word, (left.get(word) ?? 0) + 1);
  const take = (word: string) => {
    const count = left.get(word) ?? 0;
    if (count === 0) return false;
    left.set(word, count - 1);
    return true;
  };
  const accentRestored = wordsOf(amount).filter((word) => !take(word));
  return accentRestored.every(
    (word) => fold(word) !== word && take(fold(word))
  );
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
  if (BIG_IN_VIETNAMESE.test(amount) && !NUMBER_RANGE.test(amount))
    return 'large';
  return MEDIUM.test(amount) ? 'medium' : null;
}

function nearestTyped(
  modelValue: number,
  ownFigures: number[],
  mealText: string,
  scale = 1
): number | null {
  let nearest: number | null = null;
  isTypedAmount(modelValue, ownFigures, mealText, (value, typed) => {
    const candidate = typed * scale;
    const closer =
      nearest === null ||
      Math.abs(value - candidate) < Math.abs(value - nearest);
    if (near(value, candidate) && closer) nearest = candidate;
    return false;
  });
  return nearest;
}

function typedCalories(
  modelKcal: number,
  ownFigures: number[],
  mealText: string
): number | null {
  if (ownFigures.length === 0) return null;
  return nearestTyped(modelKcal, ownFigures, mealText) ?? ownFigures[0];
}

function typedGrams(
  modelGrams: number,
  ownFigures: number[],
  amount: string,
  mealText: string
): number | null {
  if (ownFigures.length === 0) return null;
  const typed = nearestTyped(modelGrams, ownFigures, mealText);
  if (typed !== null) return typed;
  const asFluidOunces =
    OUNCES.test(amount) &&
    nearestTyped(modelGrams, ownFigures, mealText, FLUID_OUNCE_PER_OUNCE);
  if (asFluidOunces) return null;
  const literal = ownFigures[0];
  const close =
    Math.abs(modelGrams / literal - 1) <= MODEL_ADJUSTED_TYPED_WEIGHT;
  return close ? literal : null;
}

function countBefore(amount: string, firstFigureAt: number): number | null {
  if (RANGE.test(amount)) return null;
  const before = amount.slice(0, firstFigureAt).trim();
  if (!before) return null;
  if (firstFigureAt < amount.length && RANGE_CONNECTOR_AT_END.test(before))
    return null;
  return readTypedCount(before);
}

function isBowlWithoutAccent(amount: string, mealText: string): boolean {
  if (!COUNT_THEN_TO.test(amount)) return false;
  const text = mealText.normalize('NFC').toLowerCase();
  const at = text.indexOf(amount.toLowerCase());
  if (at < 0) return false;
  const after = text.slice(at + amount.length);
  return /^\s+\p{L}/u.test(after);
}

export function readTypedAmount(
  dish: { amt: string; grams: number; kcal: number },
  mealText: string
): TypedAmountFacts {
  const amount = dish.amt.normalize('NFC').trim();
  if (!amount || !standsInText(amount, mealText)) return NOTHING_TYPED;
  const weights = typedWeights(amount) ?? [];
  const kcals = typedKcals(amount);
  const figures = [...weights, ...kcals].sort((a, b) => a.start - b.start);
  const rest = figures.reduceRight(
    (text, span) =>
      text.slice(0, span.start) +
      ' '.repeat(span.end - span.start) +
      text.slice(span.end),
    amount
  );
  const words = rest.toLowerCase().split(WORD_BREAK).filter(Boolean);
  const bowlTypedWithoutAccent = isBowlWithoutAccent(amount, mealText);
  const vessel = bowlTypedWithoutAccent
    ? 'tô'
    : (words.find(
        (word) => !NOT_A_UNIT.has(word) && resolveVesselFromToken(word)
      ) ?? null);
  return {
    vessel,
    size: bowlTypedWithoutAccent ? null : sizeOf(amount),
    count:
      weights.length > 0
        ? null
        : countBefore(amount, figures[0]?.start ?? amount.length),
    unitWord: vessel ?? words.filter((w) => !NOT_A_UNIT.has(w)).at(-1) ?? null,
    grams: typedGrams(
      dish.grams,
      weights.map((weight) => weight.grams),
      amount,
      mealText
    ),
    kcal: typedCalories(
      dish.kcal,
      kcals.map((figure) => figure.kcal),
      mealText
    ),
  };
}
