import { describe, expect, it, vi } from 'vitest';
import type { StreamEvent } from '@/lib/ai/streaming/types';
import {
  closedDishes,
  createSingleCallStream,
  queryStringsAsCallOne,
} from '../stream';
import { dish, user } from './fixtures';

const pizza = dish({
  n: 'pepperoni pizza',
  en: 'pepperoni pizza',
  amt: '2 slices',
  grams: 220,
  kcal: 590,
  p: 26,
  c: 66,
  f: 24,
});
const coke = dish({
  n: 'Coke',
  en: 'cola',
  grams: 330,
  kcal: 139,
  p: 0,
  c: 35,
  f: 0,
});
const answer = JSON.stringify({
  isFood: true,
  mealSlot: null,
  dishes: [pizza, coke],
});
const afterFirst = answer.indexOf('},{"n":"Coke"') + 1;

describe('closedDishes', () => {
  it('returns only the dishes whose objects have closed', () => {
    expect(closedDishes(answer.slice(0, afterFirst - 5))).toEqual([]);
    expect(closedDishes(answer.slice(0, afterFirst))).toEqual([pizza]);
    expect(closedDishes(answer)).toEqual([pizza, coke]);
  });

  it('is not fooled by braces and quotes inside a name', () => {
    const odd = dish({
      n: 'Wrap {"spicy"} ]',
      parts: [{ n: 'a}', en: 'b', g: 1 }],
    });
    const text = JSON.stringify({
      isFood: true,
      mealSlot: null,
      dishes: [odd],
    });
    expect(closedDishes(text)).toEqual([odd]);
  });

  it('skips a malformed or nameless dish', () => {
    const text = `{"isFood":true,"mealSlot":null,"dishes":[{"n":"x"},${JSON.stringify(dish({ n: '' }))},${JSON.stringify(coke)}`;
    expect(closedDishes(text)).toEqual([coke]);
  });
});

function collect(context = user()) {
  const events: StreamEvent[] = [];
  const onDishes = vi.fn();
  const stream = createSingleCallStream({
    emit: (event) => events.push(event),
    userContext: context,
    onDishes,
  });
  return { events, onDishes, stream };
}

describe('createSingleCallStream', () => {
  it('announces each dish once, name then macros, as it closes', () => {
    const { events, onDishes, stream } = collect();
    stream.handleChunk(answer.slice(0, afterFirst));
    expect(events.map((e) => e.type)).toEqual(['item_name', 'item_macros']);
    stream.handleChunk(answer.slice(0, afterFirst + 20));
    expect(events.map((e) => e.type)).toEqual([
      'item_name',
      'item_macros',
      'item_name',
    ]);
    expect(events[2]).toMatchObject({ name: 'Coke', index: 1 });
    stream.handleChunk(answer);
    expect(events.map((e) => e.type)).toEqual([
      'item_name',
      'item_macros',
      'item_name',
      'item_macros',
    ]);
    const [name, macros] = events as Extract<
      StreamEvent,
      { mealItemId: string }
    >[];
    expect(name).toMatchObject({
      type: 'item_name',
      name: 'Pepperoni pizza',
      index: 0,
    });
    expect(macros).toMatchObject({
      mealItemId: name.mealItemId,
      item: {
        id: 'item-1',
        quantity: 220,
        unit: 'g',
        macros: { calories: 590, protein: 26, carbs: 66, fat: 24 },
      },
    });
    expect(onDishes).toHaveBeenCalledTimes(2);
    expect(onDishes).toHaveBeenLastCalledWith([pizza, coke]);
  });

  it('never repeats a name when an attempt starts over, and reuses its id', () => {
    const { events, stream } = collect();
    stream.handleChunk(answer);
    stream.reset();
    stream.handleChunk(answer);
    const names = events.filter((e) => e.type === 'item_name');
    const macros = events.filter((e) => e.type === 'item_macros') as Array<{
      mealItemId: string;
    }>;
    expect(names).toHaveLength(2);
    expect(macros).toHaveLength(4);
    expect(macros[2].mealItemId).toBe(macros[0].mealItemId);
    expect(macros[3].mealItemId).toBe(macros[1].mealItemId);
    expect(macros[0].mealItemId).not.toBe(macros[1].mealItemId);
  });

  it('holds dishes named in the wrong language until the run decides', () => {
    const vietnamese = JSON.stringify({
      isFood: true,
      mealSlot: null,
      dishes: [
        dish({ n: 'Cơm tấm sườn nướng', en: 'broken rice with pork chop' }),
        coke,
      ],
    });
    const { events, stream } = collect();
    stream.handleChunk(vietnamese);
    expect(events).toEqual([]);
    stream.finish(
      ['Broken rice with pork chop', 'Coke'],
      [
        { grams: 400, kcal: 700, p: 30, c: 80, f: 25, partGrams: [400] },
        { grams: 330, kcal: 139, p: 0, c: 35, f: 0, partGrams: [330] },
      ]
    );
    expect(events.map((e) => e.type)).toEqual([
      'item_name',
      'item_macros',
      'item_name',
      'item_macros',
    ]);
    expect(events[0]).toMatchObject({
      name: 'Broken rice with pork chop',
      index: 0,
    });
  });

  it('finishes only the dishes the stream did not announce', () => {
    const { events, stream } = collect();
    stream.handleChunk(answer.slice(0, afterFirst));
    stream.finish(
      ['Pepperoni pizza', 'Coke'],
      [
        { grams: 220, kcal: 590, p: 26, c: 66, f: 24, partGrams: [220] },
        { grams: 330, kcal: 139, p: 0, c: 35, f: 0, partGrams: [330] },
      ]
    );
    expect(events.filter((e) => e.type === 'item_name')).toHaveLength(2);
    expect(events[2]).toMatchObject({ name: 'Coke', index: 1 });
  });

  it('shows a dish’s name as soon as it is written, before its numbers', () => {
    const { events, stream } = collect();
    stream.handleChunk(
      '{"isFood":true,"mealSlot":null,"dishes":[{"n":"pepperoni pi'
    );
    expect(events).toEqual([]);
    stream.handleChunk(
      '{"isFood":true,"mealSlot":null,"dishes":[{"n":"pepperoni pizza","en":"pep'
    );
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      type: 'item_name',
      name: 'Pepperoni pizza',
      index: 0,
    });
    stream.handleChunk(answer.slice(0, afterFirst));
    expect(events.map((e) => e.type)).toEqual(['item_name', 'item_macros']);
    expect((events[1] as { mealItemId: string }).mealItemId).toBe(
      (events[0] as { mealItemId: string }).mealItemId
    );
  });

  it('warms the row queries from the stream in Call 1’s field names', () => {
    const prewarm = vi.fn();
    const stream = createSingleCallStream({
      emit: () => {},
      userContext: user(),
      onDishes: () => {},
      prewarm,
    });
    stream.handleChunk(
      '{"isFood":true,"mealSlot":null,"dishes":[{"n":"Phở bò","en":"beef noodle soup","how":"n'
    );
    expect(prewarm).toHaveBeenLastCalledWith(
      '"rawName":"Phở bò","queryEn":"beef noodle soup"'
    );
    expect(queryStringsAsCallOne('{"n":"a \\"b\\"","en":"c')).toBe(
      '"rawName":"a \\"b\\""'
    );
  });
});
