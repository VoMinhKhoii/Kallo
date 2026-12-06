import { z } from 'zod';

const amount = () => z.number().nonnegative().finite();

export const singleCallPartSchema = z.object({
  n: z.string(),
  en: z.string(),
  g: amount(),
});

export const singleCallDishSchema = z.object({
  n: z.string(),
  en: z.string(),
  how: z.string(),
  amt: z.string(),
  pieces: amount(),
  gramsEach: amount(),
  grams: amount(),
  p: amount(),
  c: amount(),
  f: amount(),
  kcal: amount(),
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
