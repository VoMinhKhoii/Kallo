import { describe, expect, it } from 'vitest';
import { readTypedAmount } from '../typed-amount';

const read = (
  amt: string,
  text: string,
  model: { grams?: number; kcal?: number; pieces?: number } = {}
) =>
  readTypedAmount(
    {
      amt,
      grams: model.grams ?? 100,
      kcal: model.kcal ?? 100,
      pieces: model.pieces ?? 1,
    },
    text
  );
const NOTHING = {
  vessel: null,
  size: null,
  count: null,
  unitWord: null,
  grams: null,
  kcal: null,
};

describe('readTypedAmount, counts and containers', () => {
  it.each([
    ['2 slices', '2 slices of toast', 2],
    ['1 1/2 cups', '1 1/2 cups of rice', 1.5],
    ['3/4 cup', '3/4 cup oatmeal', 0.75],
    ['½ bowl', '½ bowl of chili', 0.5],
    ['half a cup', 'half a cup of rice', 0.5],
    ['nửa ổ', 'nửa ổ bánh mì', 0.5],
    ['a glass', 'a glass of milk', 1],
    ['2,5 chén', '2,5 chén cơm', 2.5],
    ['0 slices', '0 slices of pizza', 0],
    ['3 of the 8 slices', 'I had 3 of the 8 slices', 3],
  ])('reads the count at the start of %s', (amt, text, count) => {
    expect(read(amt, text).count).toBe(count);
  });

  it('takes a count written in words from the model when the text states it', () => {
    expect(read('two slices', 'two slices of toast', { pieces: 2 }).count).toBe(
      2
    );
    expect(read('glass', 'glass of milk', { pieces: 1 }).count).toBeNull();
    expect(
      read('a dozen, 50 kcal each', 'a dozen wings, 50 kcal each', {
        pieces: 12,
        kcal: 600,
      }).count
    ).toBe(12);
    expect(read('a couple of', 'a couple of eggs', { pieces: 2 }).count).toBe(
      2
    );
    expect(
      read('half a dozen', 'half a dozen oysters', { pieces: 6 }).count
    ).toBeNull();
    expect(read('1 ½ cups', '1 ½ cups of rice', { pieces: 1.5 }).count).toBe(
      1.5
    );
  });

  it('reads the count typed with the container, not another one', () => {
    expect(
      read('a scoop, 2 cups', 'a scoop of protein powder in 2 cups skim milk')
    ).toMatchObject({ vessel: 'cups', count: 2 });
    expect(
      read('cup and a half', 'a heap of pancit bihon (cup and a half?)', {
        pieces: 1.5,
      })
    ).toMatchObject({ vessel: 'cup', count: 1.5 });
    expect(
      read('dĩa cơm 3 món', 'lấy dĩa cơm 3 món: đậu hũ kho nấm, bầu xào').count
    ).toBeNull();
  });

  it('reads no count out of a calorie figure', () => {
    expect(
      read('160 kcal', 'a 160 kcal yogurt cup', { kcal: 160 }).count
    ).toBeNull();
    expect(
      read('100 kcal pack', '100 kcal pack of almonds', { kcal: 100 }).count
    ).toBeNull();
  });

  it('reads no count from a range or a percentage', () => {
    expect(
      read('1 to 2 slices', '1 to 2 slices of pizza', { pieces: 1.5 }).count
    ).toBeNull();
    expect(
      read('1 to 2 slices', '1 to 2 slices of pizza', { pieces: 1 }).count
    ).toBeNull();
    expect(
      read('2.5-3 cups', '2.5-3 cups of rice', { pieces: 2.75 }).count
    ).toBeNull();
    expect(
      read('1/2-1 cup', '1/2-1 cup of rice', { pieces: 1 }).count
    ).toBeNull();
    expect(
      read('200-250 kcal per bar', 'granola bar, 200-250 kcal per bar', {
        kcal: 225,
      }).count
    ).toBeNull();
    expect(
      read('20% of a 500 kcal bowl', '20% of a 500 kcal bowl of chili', {
        pieces: 0.2,
        kcal: 100,
      }).count
    ).toBeNull();
  });

  it('reads no count and no size from a range of weights or calories', () => {
    expect(
      read('200 to 250 kcal', 'granola bar, 200 to 250 kcal', { kcal: 225 })
    ).toMatchObject({ count: null, size: null, unitWord: null });
    expect(
      read('200 đến 250 kcal', 'thanh granola, 200 đến 250 kcal', {
        kcal: 225,
      })
    ).toMatchObject({ count: null, size: null, unitWord: null });
    expect(
      read('1 bowl, 300 to 400 kcal', '1 bowl of chili, 300 to 400 kcal', {
        kcal: 350,
      })
    ).toMatchObject({ vessel: 'bowl', count: 1, size: null });
    expect(
      read('150g to 200g', '150g to 200g rice', { grams: 175 })
    ).toMatchObject({ count: null, size: null });
    expect(
      read('200 to 300 kcal bowl', 'a 200 to 300 kcal bowl of soup', {
        kcal: 250,
      })
    ).toMatchObject({ vessel: 'bowl', count: null, size: null });
    expect(
      read('one to two cups', 'one to two cups of rice', { pieces: 1.5 })
    ).toMatchObject({ vessel: 'cups', count: null, size: null });
  });

  it('keeps a count typed beside a range of calories', () => {
    expect(
      read('2 bowls - 300 to 400 kcal', '2 bowls of chili - 300 to 400 kcal', {
        pieces: 2,
        kcal: 700,
      })
    ).toMatchObject({ vessel: 'bowls', count: 2, size: null });
    expect(
      read('2, 100 to 150 kcal each', '2 cookies, 100 to 150 kcal each', {
        pieces: 2,
        kcal: 250,
      }).count
    ).toBe(2);
  });

  it('reads the count typed after a calorie figure', () => {
    expect(
      read('160 kcal 2 cups', '160 kcal 2 cups of yogurt', { kcal: 160 })
    ).toMatchObject({ vessel: 'cups', count: 2 });
    expect(
      read('160 kcal half a cup', '160 kcal half a cup of yogurt', {
        kcal: 160,
      }).count
    ).toBe(0.5);
    expect(
      read('160 kcal 1-2 cups', '160 kcal 1-2 cups of yogurt', { kcal: 160 })
        .count
    ).toBeNull();
  });

  it('adds the half typed after the count', () => {
    expect(
      read('1 bát rưỡi', '1 bát rưỡi phở bò', { pieces: 1.5 })
    ).toMatchObject({ vessel: 'bát', count: 1.5 });
    expect(
      read('2 and a half cups', '2 and a half cups of rice', { pieces: 2.5 })
        .count
    ).toBe(2.5);
  });

  it('gives no count when the read does not fit the model’s own numbers', () => {
    const count = (amt: string, text: string, model: object) =>
      read(amt, text, model).count;
    expect(
      count('a fifth', 'a fifth of the pizza', { pieces: 0.2 })
    ).toBeNull();
    expect(
      count('a few slices', 'a few slices of pizza', { pieces: 3 })
    ).toBeNull();
    expect(count('150 גרם', '150 גרם אורז', { grams: 150 })).toBeNull();
    expect(
      count('1 dĩa ăn chung 3 người', '1 dĩa ăn chung 3 người', {
        pieces: 0.33,
      })
    ).toBeNull();
    expect(
      count('half of 2 bowls', 'half of 2 bowls of rice', { pieces: 1 })
    ).toBeNull();
    expect(
      count('a third of a cup', 'a third of a cup of oats', { pieces: 0.33 })
    ).toBe(0.33);
  });

  it('gives no count for a range however it is written', () => {
    const count = (amt: string, text: string, pieces: number) =>
      read(amt, text, { pieces }).count;
    expect(count('1 or 2 bowls', '1 or 2 bowls of soup', 1)).toBeNull();
    expect(count('one or two cups', 'one or two cups of rice', 1)).toBeNull();
    expect(count('một đến hai tô', 'một đến hai tô phở', 1)).toBeNull();
    expect(count('1~2 tô', '1~2 tô phở', 1)).toBeNull();
    expect(count('half-1 cup', 'half-1 cup of rice', 1)).toBeNull();
    expect(count('about 1-2 cups', 'about 1-2 cups of rice', 1)).toBeNull();
    expect(
      count('about 50% of a bowl', 'about 50% of a bowl of rice', 1)
    ).toBeNull();
    expect(count('1 cup to 2 cups', '1 cup to 2 cups of rice', 1.5)).toBeNull();
  });

  it('reads no count out of a weight written in a way the weight reader skips', () => {
    expect(
      read('16 fl oz cup', '16 fl oz cup of iced latte', { grams: 473 })
    ).toMatchObject({ vessel: 'cup', count: null });
    expect(
      read('12-oz bowl', '12-oz bowl of chicken noodle soup', { grams: 340 })
    ).toMatchObject({ vessel: 'bowl', count: null });
    expect(
      read('2-l pitcher', '2-l pitcher of lemonade', { grams: 2000 }).count
    ).toBeNull();
    expect(
      read('10-kcal cup', '10-kcal cup of jelly', { kcal: 10 }).count
    ).toBeNull();
  });

  it('reads no count out of a zero figure', () => {
    expect(read('0 kcal', '0 kcal coke zero').count).toBeNull();
    expect(read('0g', '0g sugar yogurt').count).toBeNull();
  });

  it('reads the count and its unit after a calorie figure and a comma', () => {
    expect(
      read('160 kcal, 2 slices', '160 kcal, 2 slices of toast', {
        pieces: 2,
        kcal: 160,
      })
    ).toMatchObject({ count: 2, unitWord: 'slices', kcal: 160 });
  });

  it('reads "to" as big only where a Vietnamese size word stands', () => {
    expect(read('up to 2 bowls', 'up to 2 bowls of soup').size).toBeNull();
    expect(read('1 cup to 2 cups', '1 cup to 2 cups of rice').size).toBeNull();
    expect(
      read('close to 300 kcal bowl', 'close to 300 kcal bowl of soup', {
        kcal: 300,
      }).size
    ).toBeNull();
    expect(read('ly to', 'trà sữa ly to').size).toBe('large');
  });

  it('reads a counter word, a container word and its size', () => {
    expect(read('2 slices', '2 slices of sourdough toast')).toMatchObject({
      unitWord: 'slices',
      vessel: null,
    });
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
    expect(
      read('2 slices, 300 kcal total', '2 slices, 300 kcal total', {
        kcal: 300,
      })
    ).toMatchObject({ unitWord: 'slices', count: 2 });
  });

  it('keeps a count and a container typed beside calories', () => {
    expect(
      read('2 tô, 500 kcal mỗi tô', '2 tô phở bò, 500 kcal mỗi tô', {
        kcal: 1000,
      })
    ).toMatchObject({ count: 2, vessel: 'tô', kcal: 1000 });
    expect(
      read('2 bowls - 900 kcal', '2 bowls of ramen - 900 kcal', { kcal: 900 })
    ).toMatchObject({ count: 2, vessel: 'bowls', kcal: 900 });
  });

  it('accepts an amount typed without accents, and nothing that is not in the text', () => {
    expect(read('2 chén', 'an 2 chen com')).toMatchObject({
      vessel: 'chén',
      count: 2,
    });
    expect(read('', 'a banana')).toEqual(NOTHING);
    expect(read('3 large bowls', 'a banana')).toEqual(NOTHING);
    expect(read('500 kcal', 'a banana')).toEqual(NOTHING);
  });

  it('never lets an unaccented word stand for a different accented one', () => {
    expect(read('1 tô to', '1 tô phở bò')).toEqual(NOTHING);
    expect(read('1 lon lớn', '1 lon coca')).toEqual(NOTHING);
    expect(read('1 lon', '1 tô phở lớn')).toEqual(NOTHING);
  });

  it('reads an unaccented "to" as the bowl only right after the count the person typed', () => {
    expect(read('2 to', '2 to pho bo')).toMatchObject({
      vessel: 'tô',
      count: 2,
      unitWord: 'tô',
      size: null,
    });
    expect(read('2 to', 'pho bo 2 to')).toMatchObject({
      vessel: 'tô',
      count: 2,
    });
    expect(read('2 to', 'pho bo 2 to, 1 ly tra da')).toMatchObject({
      vessel: 'tô',
      count: 2,
    });
    expect(read('1 tô', 'an 1 to pho')).toMatchObject({
      vessel: 'tô',
      count: 1,
    });
    expect(read('1 to', '1 bánh mì to')).toMatchObject({
      vessel: null,
      size: 'large',
      count: 1,
    });
    expect(read('1 ổ to', '1 ổ bánh mì to')).toMatchObject({
      vessel: null,
      size: 'large',
      unitWord: 'ổ',
      count: 1,
    });
    expect(read('3 to 4 oz', '3 to 4 oz grilled salmon')).toMatchObject({
      vessel: null,
      count: null,
    });
    expect(read('1 to 2 slices', '1 to 2 slices of pizza')).toMatchObject({
      vessel: null,
      size: null,
      unitWord: 'slices',
    });
  });
});

describe('readTypedAmount, typed weights', () => {
  it('locks the exact typed weight when the model agrees with it', () => {
    expect(
      read('150g', '150g grilled chicken breast', { grams: 150 })
    ).toMatchObject({ grams: 150, count: null, kcal: null });
    expect(read('6 oz', '6 oz sirloin', { grams: 170 }).grams).toBeCloseTo(
      170.1,
      1
    );
    expect(
      read('half of a 400g', 'half of a 400g burrito', { grams: 200 }).grams
    ).toBe(200);
    expect(
      read('1kg', 'ăn chung 1kg tôm luộc với 3 đứa bạn', { grams: 250 }).grams
    ).toBe(250);
    expect(
      read('2, 150g each', '2 burgers, 150g each', { grams: 300 }).grams
    ).toBe(300);
  });

  it('locks a plain typed weight when the model drifted a little from it', () => {
    expect(
      read('330g', '330g cooked spinach with soy sauce', { grams: 346 }).grams
    ).toBe(330);
    expect(read('6 oz', '6 oz sirloin', { grams: 165 }).grams).toBeCloseTo(
      170.1,
      1
    );
  });

  it('leaves the model’s grams alone when they do not match what was typed', () => {
    expect(
      read('150g', '150g chicken and 200g rice', { grams: 200 }).grams
    ).toBeNull();
    expect(
      read('100g', '100g beef hot dog on a white bun', { grams: 185 }).grams
    ).toBeNull();
    expect(
      read('20, 25g each', '20 dumplings, 25g each', { grams: 500 }).grams
    ).toBeNull();
    expect(
      read('1.5 cans of 330ml', '1.5 cans of 330ml beer', { grams: 495 }).grams
    ).toBeNull();
  });

  it('leaves a drink the model read in fluid ounces as the model wrote it', () => {
    expect(read('12 oz', '12 oz beer', { grams: 355 }).grams).toBeNull();
    expect(
      read('2 16 oz cans', '2 16 oz cans of sugar free monster', { grams: 946 })
        .grams
    ).toBeNull();
    expect(
      read('5 light beers (12 oz cans)', '5 light beers (12 oz cans)', {
        grams: 1775,
      }).grams
    ).toBeNull();
    expect(
      read('6 12oz', '6 12oz light beers', { grams: 2130 }).grams
    ).toBeNull();
  });
});

describe('readTypedAmount, typed calories', () => {
  it('locks the exact typed figure, share or multiple the model matched', () => {
    expect(
      read('160 kcal', 'a 160 kcal yogurt cup', { kcal: 160 })
    ).toMatchObject({ kcal: 160, grams: null });
    expect(
      read('2, 80 kcal each', '2 cookies, 80 kcal each', { kcal: 160 })
    ).toMatchObject({ kcal: 160, count: 2 });
    expect(
      read('half of a 300 kcal', 'half of a 300 kcal muffin', { kcal: 150 })
        .kcal
    ).toBe(150);
    expect(
      read('110kcal mỗi hộp', '2 hộp sữa 110kcal mỗi hộp', { kcal: 220 }).kcal
    ).toBe(220);
    expect(
      read('500 kcal', '1 bánh mì thịt, 500 kcal', { kcal: 492 }).kcal
    ).toBe(500);
    expect(
      read('half of a 285 kcal', 'half of a 285 kcal muffin', { kcal: 143 })
        .kcal
    ).toBe(142.5);
  });

  it('locks a plain typed figure whatever the model estimated', () => {
    expect(read('160 kcal', 'a 160 kcal yogurt cup', { kcal: 190 }).kcal).toBe(
      160
    );
  });

  it('snaps to a figure of the dish’s own amount, never another dish’s', () => {
    expect(
      read(
        'half of a 500 kcal',
        '245 kcal latte and half of a 500 kcal pizza',
        { kcal: 250 }
      ).kcal
    ).toBe(250);
    expect(
      read('2, 80 kcal each', '162 kcal latte and 2 cookies 80 kcal each', {
        kcal: 160,
      }).kcal
    ).toBe(160);
    expect(
      read('78 kcal each', '1 yogurt 155 kcal, 2 eggs 78 kcal each', {
        kcal: 156,
      }).kcal
    ).toBe(156);
    expect(
      read(
        '250 kcal',
        'strawberry yogurt 245 kcal, chocolate yogurt 250 kcal',
        { kcal: 250 }
      ).kcal
    ).toBe(250);
  });

  it('leaves the model’s total alone when the text scales the figure in a way code cannot check', () => {
    expect(
      read(
        '200g, 165 kcal per 100g',
        '200g chicken breast, 165 kcal per 100g',
        { grams: 200, kcal: 330 }
      )
    ).toMatchObject({ grams: 200, kcal: null });
    expect(
      read('15, 50 kcal each', '15 chicken nuggets, 50 kcal each', {
        kcal: 750,
      }).kcal
    ).toBeNull();
    expect(
      read('a dozen, 50 kcal each', 'a dozen wings, 50 kcal each', {
        kcal: 600,
      }).kcal
    ).toBeNull();
    expect(
      read(
        '1.5 scoops, 120 kcal per scoop',
        '1.5 scoops whey, 120 kcal per scoop',
        { kcal: 180 }
      ).kcal
    ).toBeNull();
    expect(
      read('half of a 300 kcal', 'half of a 300 kcal muffin', { kcal: 170 })
        .kcal
    ).toBeNull();
    expect(
      read('15, 160 kcal per serving', '15 potato chips 160 kcal per serving', {
        kcal: 160,
      }).kcal
    ).toBe(160);
  });
});
