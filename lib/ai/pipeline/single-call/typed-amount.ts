import {
  isTypedAmount,
  near,
  typedKcals,
  typedWeights,
  wordsOf,
} from '@/lib/ai/pipeline/grounded/text-checks/typed-amounts';
import { isTypedCount } from '@/lib/ai/pipeline/grounded/text-checks/typed-counts';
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

const wholeWords = (alternatives: string) =>
  new RegExp(`(?<!\\p{L})(?:${alternatives})(?!\\p{L})`, 'iu');

const SMALL = wholeWords(
  "small|little|mini|kids?|kid’s|kid's|snack|fun size|dipping|short|bite size|nhỏ|bé"
);
const LARGE = wholeWords(
  'large|big|huge|jumbo|tall|grande|venti|king size|lớn|bự|đầy'
);
const MEDIUM = wholeWords('medium|regular|vừa');
const BIG_IN_VIETNAMESE = /(?<!\p{L})to(?=\s*(?:$|[,;.()]))/iu;
const FIGURE_MARK = '#';
const NUMBER_WORD =
  'one|two|three|four|five|six|seven|eight|nine|ten|half|a|an|một|mot|hai|ba|bốn|năm|nửa|nua';
const RANGE_END = `(?:[\\d#½¼¾]|(?:${NUMBER_WORD})(?!\\p{L}))`;
const RANGE_LINK = `\\s*(?:[-–—~]\\s*|(?:to|or|đến|den|hoặc)\\s+)${RANGE_END}`;
const LEADING_FILLER =
  /^(?:[\s#~≈:–—-]|(?:about|around|roughly|approximately|maybe|khoảng|tầm|chừng|cỡ)(?!\p{L}))+/iu;
const LEADING_WORD_RANGE = new RegExp(
  `^(?:${NUMBER_WORD})(?!\\p{L})${RANGE_LINK}`,
  'iu'
);
const LEADING_NUMBER =
  /^(?:(\d+)\s+(\d+)\s*\/\s*(\d+)|(\d+)\s*\/\s*(\d+)|(\d+(?:[.,]\d+)?)\s*([½¼¾])?|([½¼¾]))/u;
const NOT_A_COUNT_NEXT = new RegExp(
  `^(?:[.,]?\\d|\\s*[%/]|${RANGE_LINK}|[\\s-]*(?:fl\\.?\\s*)?(?:k?cal|calories?|calo|g|gr|grams?|kg|ml|l|oz|lbs?)(?!\\p{L}))`,
  'iu'
);
const LEADING_HALF =
  /^(?:half|nửa|nua)(?!\p{L})(?!\s+(?:of\s+)?(?:(?:a\s+)?dozen|\d))/iu;
const HALF_MORE = wholeWords('rưỡi|ruoi|and a half');
const FRACTION_SIGNS: Record<string, number> = {
  '½': 0.5,
  '¼': 0.25,
  '¾': 0.75,
};
const COUNT_THEN_TO =
  /^\s*(?:\d+(?:[.,]\d+)?|\d+\s*\/\s*\d+|[½¼¾]|nửa|nua|một|mot|hai|ba)\s+to\s*$/iu;
const OUNCES = wholeWords('oz|ounces?');
const FLUID_OUNCE_PER_OUNCE = 29.57 / 28.35;
const MODEL_ADJUSTED_TYPED_WEIGHT = 0.15;
const SCALING_WORDS = wholeWords(
  'half|halves|nửa|nua|rưỡi|each|per|mỗi|moi|of|share[ds]?|split|chia|dozen|couple|two|three|four|five|six|seven|eight|nine|ten|hai|ba|bốn|năm'
);
const SCALING_SIGNS = /[\d½¼¾%/]/;
const WORD_BREAK = /[^\p{L}]+/u;
const CLAUSE_BREAK = /[;(]|,(?!\d)/;
const HAS_WORDS = /[\p{L}\d]/u;

const NOT_A_UNIT = new Set([
  'a',
  'an',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'twelve',
  'half',
  'một',
  'mot',
  'hai',
  'ba',
  'bốn',
  'năm',
  'nửa',
  'nua',
  'of',
  'the',
  'each',
  'per',
  'mỗi',
  'moi',
  'total',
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
  'đến',
  'den',
  'or',
  'hoặc',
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

function sizeOf(amount: string): TypedAmountFacts['size'] {
  if (SMALL.test(amount)) return 'small';
  if (LARGE.test(amount) || BIG_IN_VIETNAMESE.test(amount)) return 'large';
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
  plainFigure: boolean,
  mealText: string
): number | null {
  if (ownFigures.length === 0) return null;
  const typed = nearestTyped(modelKcal, ownFigures, mealText);
  if (typed !== null) return typed;
  return plainFigure ? ownFigures[0] : null;
}

function typedGrams(
  modelGrams: number,
  ownFigures: number[],
  plainFigure: boolean,
  amount: string,
  mealText: string
): number | null {
  if (ownFigures.length === 0) return null;
  const typed = nearestTyped(modelGrams, ownFigures, mealText);
  if (typed !== null) return typed;
  if (!plainFigure) return null;
  const asFluidOunces =
    OUNCES.test(amount) &&
    nearestTyped(modelGrams, ownFigures, mealText, FLUID_OUNCE_PER_OUNCE);
  if (asFluidOunces) return null;
  const literal = ownFigures[0];
  const close =
    Math.abs(modelGrams / literal - 1) <= MODEL_ADJUSTED_TYPED_WEIGHT;
  return close ? literal : null;
}

function leadingNumber(number: RegExpMatchArray): number | null {
  const [, whole, over, under, top, bottom, plain, plus, sign] = number;
  if (whole)
    return Number(under) > 0
      ? Number(whole) + Number(over) / Number(under)
      : null;
  if (top) return Number(bottom) > 0 ? Number(top) / Number(bottom) : null;
  if (plain)
    return (
      Number.parseFloat(plain.replace(',', '.')) + (FRACTION_SIGNS[plus] ?? 0)
    );
  return FRACTION_SIGNS[sign] ?? null;
}

const same = (a: number, b: number) => Math.abs(a - b) < 0.02;

function typedCount(
  model: { pieces: number; grams: number },
  lead: string
): number | null {
  if (LEADING_WORD_RANGE.test(lead)) return null;
  const fitsModel = (count: number) =>
    same(count, model.pieces) ||
    (model.pieces === 1 && !(count > 0 && same(count, model.grams)));
  const number = lead.match(LEADING_NUMBER);
  const half = number ? null : lead.match(LEADING_HALF);
  const after = lead.slice((number ?? half)?.[0].length ?? 0);
  if ((number || half) && NOT_A_COUNT_NEXT.test(after)) return null;
  const whole = number ? leadingNumber(number) : null;
  const read =
    whole === null
      ? half
        ? 0.5
        : null
      : whole + (HALF_MORE.test(after) ? 0.5 : 0);
  if (read !== null && fitsModel(read)) return read;
  return isTypedCount(model.pieces, lead) ? model.pieces : null;
}

function isBowlWithoutAccent(amount: string, mealText: string): boolean {
  if (!COUNT_THEN_TO.test(amount)) return false;
  const text = mealText.normalize('NFC').toLowerCase();
  const at = text.indexOf(amount.toLowerCase());
  return at >= 0 && !/^\s*\d/.test(text.slice(at + amount.length));
}

const wordsIn = (text: string) =>
  text.toLowerCase().split(WORD_BREAK).filter(Boolean);

export function readTypedAmount(
  dish: { amt: string; pieces: number; grams: number; kcal: number },
  mealText: string
): TypedAmountFacts {
  const amount = dish.amt.normalize('NFC').trim();
  if (!amount || !standsInText(amount, mealText)) return NOTHING_TYPED;
  const readWeights = typedWeights(amount);
  const weights = readWeights ?? [];
  const kcals = typedKcals(amount);
  const figures = [...weights, ...kcals].sort((a, b) => a.start - b.start);
  const rest = figures.reduceRight(
    (text, span) =>
      text.slice(0, span.start) +
      FIGURE_MARK.repeat(span.end - span.start) +
      text.slice(span.end),
    amount
  );
  const plainFigure =
    figures.length === 1 &&
    !SCALING_SIGNS.test(rest) &&
    !SCALING_WORDS.test(rest);
  const bowlTypedWithoutAccent = isBowlWithoutAccent(amount, mealText);
  const vessel = bowlTypedWithoutAccent
    ? 'tô'
    : (wordsIn(rest).find(
        (word) => !NOT_A_UNIT.has(word) && resolveVesselFromToken(word)
      ) ?? null);
  const clauses = rest.split(CLAUSE_BREAK);
  const counted =
    clauses.find((clause) => vessel && wordsIn(clause).includes(vessel)) ??
    clauses.find((clause) => HAS_WORDS.test(clause)) ??
    '';
  const lead = counted.replace(LEADING_FILLER, '');
  const counterWord =
    wordsIn(lead.split(FIGURE_MARK)[0])
      .filter((word) => !NOT_A_UNIT.has(word))
      .at(-1) ?? null;
  return {
    vessel,
    size: bowlTypedWithoutAccent ? null : sizeOf(rest),
    count:
      readWeights === null || weights.length > 0
        ? null
        : typedCount(dish, lead),
    unitWord: vessel ?? counterWord,
    grams: typedGrams(
      dish.grams,
      weights.map((weight) => weight.grams),
      plainFigure,
      amount,
      mealText
    ),
    kcal: typedCalories(
      dish.kcal,
      kcals.map((figure) => figure.kcal),
      plainFigure,
      mealText
    ),
  };
}
