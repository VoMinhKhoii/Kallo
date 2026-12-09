import { checkDecompositionLanguage } from '@/lib/ai/language/guard';
import { createCompactIdSequence } from '@/lib/ai/pipeline/contracts/compact-id';
import type { StreamEvent } from '@/lib/ai/streaming/types';
import type { MealDecomposition } from '@/lib/ai/types/decomposition';
import type { UserContext } from '@/lib/ai/types/user-context';
import { capitalizeFirst } from '@/lib/core/text/capitalize';
import { type PartNumbers, previewMealItem } from './assemble';
import {
  clampParts,
  type SingleCallDish,
  singleCallDishSchema,
} from './schema';

const OPEN_DISH_NAME = /^\{\s*"n"\s*:\s*"((?:[^"\\]|\\.)*)"/;
const QUERY_STRING = /"(n|en)"\s*:\s*"((?:[^"\\]|\\.)*)"/g;

export function closedDishes(accumulated: string): SingleCallDish[] {
  return scanDishes(accumulated).closed;
}

function openDishName(text: string): string | null {
  const match = text.match(OPEN_DISH_NAME);
  if (!match) return null;
  try {
    const name: unknown = JSON.parse(`"${match[1]}"`);
    return typeof name === 'string' && name.trim() ? name : null;
  } catch {
    return null;
  }
}

export function queryStringsAsCallOne(accumulated: string): string {
  return [...accumulated.matchAll(QUERY_STRING)]
    .map(([, field, value]) =>
      field === 'n' ? `"rawName":"${value}"` : `"queryEn":"${value}"`
    )
    .join(',');
}

function scanDishes(accumulated: string): {
  closed: SingleCallDish[];
  openName: string | null;
} {
  const key = accumulated.indexOf('"dishes"');
  const open = key < 0 ? -1 : accumulated.indexOf('[', key);
  if (open < 0) return { closed: [], openName: null };
  const dishes: SingleCallDish[] = [];
  let depth = 0;
  let start = -1;
  let inString = false;
  let escaped = false;
  for (let at = open + 1; at < accumulated.length; at++) {
    const char = accumulated[at];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === '{' || char === '[') {
      if (depth === 0 && char === '{') start = at;
      depth++;
    } else if (char === '}' || char === ']') {
      if (depth === 0) break;
      depth--;
      if (depth === 0 && start >= 0) {
        const parsed = parseDish(accumulated.slice(start, at + 1));
        if (parsed) dishes.push(parsed);
        start = -1;
      }
    }
  }
  return {
    closed: dishes,
    openName: start >= 0 ? openDishName(accumulated.slice(start)) : null,
  };
}

function parseDish(json: string): SingleCallDish | null {
  try {
    const parsed = singleCallDishSchema.safeParse(JSON.parse(json));
    return parsed.success && parsed.data.n.trim()
      ? clampParts({ isFood: true, mealSlot: null, dishes: [parsed.data] })
          .dishes[0]
      : null;
  } catch {
    return null;
  }
}

function namesOf(
  dishes: SingleCallDish[],
  openName: string | null = null
): MealDecomposition {
  const closed = dishes.map((dish) => ({
    name: dish.n,
    ingredients: (dish.parts.length > 0 ? dish.parts : [dish]).map((part) => ({
      rawName: part.n,
    })),
  }));
  const open = openName
    ? [{ name: openName, ingredients: [{ rawName: openName }] }]
    : [];
  return { mealItems: [...closed, ...open] } as unknown as MealDecomposition;
}

const estimateOf = (dish: SingleCallDish): PartNumbers => ({
  grams: dish.grams,
  kcal: dish.kcal,
  p: dish.p,
  c: dish.c,
  f: dish.f,
});

export function createSingleCallStream(args: {
  emit: (event: StreamEvent) => void;
  userContext: UserContext;
  onDishes: (dishes: SingleCallDish[]) => void;
  prewarm?: (callOneText: string) => void;
}) {
  const { emit, userContext } = args;
  const sequence = createCompactIdSequence();
  const named: string[] = [];
  let withMacros = 0;
  let seen = 0;
  let held = false;

  const announceName = (name: string) => {
    const mealItemId = sequence.nextMealItemId();
    emit({ type: 'item_name', name, index: named.length, mealItemId });
    named.push(mealItemId);
  };
  const announceMacros = (name: string, estimate: PartNumbers) => {
    const index = withMacros;
    emit({
      type: 'item_macros',
      mealItemId: named[index],
      item: previewMealItem(index, name, estimate, userContext),
    });
    withMacros = index + 1;
  };
  const inLanguage = (dishes: SingleCallDish[], openName: string | null) =>
    checkDecompositionLanguage(namesOf(dishes, openName), userContext).ok;

  return {
    reset() {
      withMacros = 0;
      seen = 0;
      held = false;
    },
    handleChunk(accumulated: string) {
      args.prewarm?.(queryStringsAsCallOne(accumulated));
      const { closed, openName } = scanDishes(accumulated);
      if (closed.length > seen) {
        seen = closed.length;
        args.onDishes(closed);
      }
      if (held) return;
      for (let index = withMacros; index < closed.length; index++) {
        if (!inLanguage(closed.slice(0, index + 1), null)) {
          held = true;
          return;
        }
        const name = capitalizeFirst(closed[index].n);
        if (named.length === index) announceName(name);
        announceMacros(name, estimateOf(closed[index]));
      }
      if (openName && named.length === closed.length) {
        if (!inLanguage(closed, openName)) {
          held = true;
          return;
        }
        announceName(capitalizeFirst(openName));
      }
    },
    finish(names: string[], estimates: Array<PartNumbers>) {
      for (let index = withMacros; index < names.length; index++) {
        if (named.length === index) announceName(names[index]);
        announceMacros(names[index], estimates[index]);
      }
    },
  };
}
