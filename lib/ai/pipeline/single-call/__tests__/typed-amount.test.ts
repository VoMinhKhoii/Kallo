import { describe, expect, it } from 'vitest';
import { readTypedAmount, readTypedCount } from '../typed-amount';

const read = (amt: string, text: string, grams = 100) =>
  readTypedAmount({ amt, grams }, text);

describe('readTypedCount', () => {
  it.each([
    ['2 slices', 2],
    ['1 1/2 cups', 1.5],
    ['3/4 cup', 0.75],
    ['½ bowl', 0.5],
    ['half a cup', 0.5],
    ['nửa ổ', 0.5],
    ['a glass', 1],
    ['a dozen', 12],
    ['half a dozen', 6],
    ['2,5 chén', 2.5],
    ['glass', null],
  ])('reads %s as %s', (text, count) => {
    expect(readTypedCount(text)).toBe(count);
  });
});

describe('readTypedAmount', () => {
  it('reads a typed weight and keeps the grams the model wrote for it', () => {
    const facts = read('150g', '150g grilled chicken breast', 150);
    expect(facts).toMatchObject({ grams: 150, count: null, kcal: null });
  });

  it('keeps a share of a typed weight', () => {
    const facts = read('half of a 400g', 'half of a 400g burrito', 200);
    expect(facts.grams).toBe(200);
  });

  it('falls back to the typed weight when the model wrote another', () => {
    const facts = read('330g', '330g cooked spinach with soy sauce', 346);
    expect(facts.grams).toBe(330);
  });

  it('converts ounces and kilograms through the shared reader', () => {
    expect(read('6 oz', '6 oz sirloin', 170).grams).toBe(170);
    expect(read('6 oz', '6 oz sirloin', 200).grams).toBeCloseTo(170.1, 1);
    expect(read('1kg', 'ăn chung 1kg tôm luộc với 3 đứa bạn', 250).grams).toBe(
      250
    );
  });

  it('reads typed calories, with no count beside them', () => {
    const facts = read('160 kcal', 'a 160 kcal yogurt cup');
    expect(facts).toMatchObject({ kcal: 160, grams: null, count: null });
  });

  it('reads a count with its counter word', () => {
    expect(read('2 slices', '2 slices of sourdough toast')).toMatchObject({
      count: 2,
      unitWord: 'slices',
      vessel: null,
    });
  });

  it('reads a container word and its size', () => {
    expect(read('a big bowl', 'a big bowl of chicken ramen')).toMatchObject({
      vessel: 'bowl',
      size: 'large',
      count: 1,
    });
    expect(read('2 tô', '2 tô phở bò tái')).toMatchObject({
      vessel: 'tô',
      count: 2,
      unitWord: 'tô',
    });
    expect(read('ly nhỏ', 'cà phê sữa đá ly nhỏ')).toMatchObject({
      vessel: 'ly',
      size: 'small',
      count: null,
    });
  });

  it('accepts an amount typed without diacritics', () => {
    expect(read('2 chén', 'an 2 chen com')).toMatchObject({
      vessel: 'chén',
      count: 2,
    });
  });

  it('keeps a typed zero', () => {
    expect(
      read('0 slices', '0 slices of pizza, 1 can of coke', 0)
    ).toMatchObject({ count: 0, unitWord: 'slices' });
  });

  it('reads nothing from an empty amount or one that is not in the text', () => {
    const nothing = {
      vessel: null,
      size: null,
      count: null,
      unitWord: null,
      grams: null,
      kcal: null,
    };
    expect(read('', 'a banana')).toEqual(nothing);
    expect(read('3 large bowls', 'a banana')).toEqual(nothing);
    expect(read('500 kcal', 'a banana')).toEqual(nothing);
  });
});
