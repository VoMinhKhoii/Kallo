import { z } from 'zod';
import { graphemePrefix } from '@/lib/core/text/grapheme-prefix';

const LONGEST_NAME = 120;
const LONGEST_QUERY = 200;
const LONGEST_AMOUNT = 80;

const text = (longest: number) =>
  z.string().overwrite((value) => graphemePrefix(value, longest));
const amount = () => z.number().nonnegative().finite();

export const singleCallPartSchema = z.object({
  n: text(LONGEST_NAME),
  en: text(LONGEST_QUERY),
  g: z.number().finite(),
  k: z.number().finite(),
  p: z.number().finite(),
  c: z.number().finite(),
  f: z.number().finite(),
  adj: z.boolean(),
});

export const singleCallDishSchema = z.object({
  n: text(LONGEST_NAME),
  en: text(LONGEST_QUERY),
  how: text(LONGEST_NAME),
  amt: text(LONGEST_AMOUNT),
  pieces: amount(),
  gramsEach: amount(),
  grams: amount(),
  p: amount(),
  c: amount(),
  f: amount(),
  kcal: amount(),
  adj: z.boolean(),
  parts: z.array(singleCallPartSchema),
});

export const singleCallAnswerSchema = z.object({
  isFood: z.boolean(),
  mealSlot: z
    .enum(['breakfast', 'brunch', 'lunch', 'dinner', 'snack'])
    .nullable(),
  dishes: z.array(singleCallDishSchema),
});

export type SingleCallPart = z.infer<typeof singleCallPartSchema>;
export type SingleCallDish = z.infer<typeof singleCallDishSchema>;
export type SingleCallAnswer = z.infer<typeof singleCallAnswerSchema>;

export function clampParts(answer: SingleCallAnswer): SingleCallAnswer {
  for (const dish of answer.dishes) {
    for (const part of dish.parts) {
      for (const key of ['g', 'k', 'p', 'c', 'f'] as const) {
        part[key] = Math.max(0, part[key]);
      }
    }
  }
  return answer;
}
