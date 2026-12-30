import assert from 'node:assert/strict';
import { describe, expect, it } from 'vitest';
import { switchedFoodPath } from '@/lib/seo/food-pages/slugs';
import { linkWords } from '../linked-words';
import { FOOD_PAGE_CHROME } from '../page-copy';
import {
  FOOD_PAGES,
  kcalSpan,
  mealKcal,
  medianMealKcal,
  pagesByGroup,
  pagesOf,
  relatedPages,
  similarCaloriePages,
  sourcesOf,
} from '../pages';
import {
  FOOD_PAGE_LOCALES,
  FOOD_SLUGS,
  foodHubPath,
  foodLocaleOf,
  foodPagePath,
  isFoodLocale,
  isFoodSlug,
} from '../slugs';
import { FOOD_GROUPS, type FoodPageCapture } from '../types';

// Each ingredient is rounded on its own, so their sum can drift from the card
// total by about half a kcal per ingredient.
const roundingSlack = (count: number) => Math.ceil(count / 2);

const ALL_SLUGS = FOOD_PAGE_LOCALES.flatMap((locale) => FOOD_SLUGS[locale]);

describe.each(ALL_SLUGS)('food page %s', (slug) => {
  const page = FOOD_PAGES[slug];
  const { variants } = page.capture;

  it('captured exactly the meals it lists, in order and word for word', () => {
    // A meal reworded in meals.ts without a fresh capture fails here.
    expect(variants.map((v) => [v.key, v.text])).toEqual(
      page.meals.map((m) => [m.key, m.text])
    );
    expect(variants.map((v) => v.key)).toContain(page.breakdownOf);
  });

  it('adds each meal’s ingredients up to its card total', () => {
    for (const variant of variants) {
      const sum = variant.ingredients.reduce((n, i) => n + i.kcal, 0);
      expect(
        Math.abs(sum - mealKcal(variant)),
        `${variant.key}: ingredients ${sum} vs card ${mealKcal(variant)}`
      ).toBeLessThanOrEqual(roundingSlack(variant.ingredients.length));
    }
  });

  it('links only dishes its meals name, to other pages in its locale', () => {
    for (const meal of page.meals) {
      for (const link of meal.links ?? []) {
        expect(isFoodSlug(page.locale, link.to), link.to).toBe(true);
        expect(link.to).not.toBe(slug);
      }
      // Every link renders: its words stand whole in the text and overlap no
      // other link. Order is linkWords' own test; here both sides are sorted.
      const rendered = linkWords(meal.text, meal.links ?? [])
        .filter((part) => part.to)
        .map((part) => `${part.text} → ${part.to}`);
      expect(rendered.sort(), meal.key).toEqual(
        (meal.links ?? []).map((link) => `${link.words} → ${link.to}`).sort()
      );
    }
  });

  it('sits in one of its own locale’s hub groups', () => {
    expect(Object.keys(FOOD_GROUPS[page.locale])).toContain(page.group);
  });

  it('names its food tables in its own language', () => {
    const other = page.locale === 'vi' ? 'National Institute' : 'Viện';
    expect(sourcesOf(page)).not.toContain(other);
  });
});

it.each([
  ['chao-long', 'day-du', 'Cháo lòng', 1],
  ['rau-muong-xao-toi', 'trung-chien', 'Rau muống xào tỏi', 1],
  ['rau-muong-xao-toi', 'nhieu-dau', 'Rau muống xào tỏi', 1],
  ['bun-rieu', 'day-du', 'Bún riêu cua', 1],
  ['trung-chien', 'hai-qua-ran-hanh', 'Trứng rán hành', 1],
  ['trung-chien', 'khong-dau', 'Trứng gà chiên', 1],
  ['banh-khot', 'dia-10-cai', 'Bánh khọt', 10],
  ['banh-khot', 'chay', 'Bánh khọt chay', 10],
  ['banh-xeo', 'chay', 'Bánh xèo chay', 1],
  ['com-tam-suon', 'chi-suon', 'Cơm tấm sườn nướng', 1],
  ['com-tam-suon', 'nua-com', 'Cơm tấm sườn', 1],
  ['ca-phe-sua-da', 'quan-coc', 'Cà phê sữa đá', 1],
  ['ca-phe-sua-da', 'nha-pha', 'Cà phê sữa đá', 1],
  ['com-chien', 'hai-san', 'Cơm chiên hải sản', 1],
  ['com-chien', 'duong-chau', 'Cơm chiên Dương Châu', 1],
  ['suon-xao-chua-ngot', 'com-nha', 'Sườn xào chua ngọt', 5],
  ['suon-xao-chua-ngot', 'chi-suon', 'Sườn non xào chua ngọt', 6],
] as const)(
  'quotes calories per portion without sides for %s in %s',
  (slug, key, name, count) => {
    const page = FOOD_PAGES[slug];
    const meal = page.capture.variants.find((variant) => variant.key === key);
    const dish = meal?.dishes.find((row) => row.name === name);
    assert(dish);
    const perPortion = Math.round(dish.calories / count);
    expect(page.answers?.map(({ answer }) => answer)).toContainEqual(
      expect.stringContaining(`${perPortion} calo`)
    );
  }
);

it.each([
  ['100g sợi hủ tiếu bao nhiêu calo?', 'xao-nha', 'Hủ tiếu khô'],
  ['100g hủ tiếu luộc bao nhiêu calo?', 'go', 'Hủ tiếu'],
])(
  'uses the noodle weight from the right preparation for %s',
  (question, key, name) => {
    const page = FOOD_PAGES['hu-tieu'];
    const meal = page.capture.variants.find((variant) => variant.key === key);
    const noodles = meal?.ingredients.find((row) => row.name === name);
    assert(noodles);
    const per100g = Math.round((noodles.kcal * 100) / noodles.grams);
    const answer = page.answers?.find((item) => item.question === question);
    expect(answer?.answer.split('.')[0]).toContain(`${per100g} calo`);
  }
);

it('splits the café avocado toast evenly with and without the oil', () => {
  const page = FOOD_PAGES['avocado-toast'];
  const cafe = page.capture.variants.find(({ key }) => key === 'cafe');
  assert(cafe);
  const oil = cafe.ingredients.find(({ name }) => name === 'Olive oil');
  assert(oil);
  const answer = page.answers?.find(({ question }) =>
    question.includes('one slice of avocado on toast')
  )?.answer;
  const total = mealKcal(cafe);
  expect(answer).toContain(`${Math.round(total / 2)} kcal`);
  expect(answer).toContain(`${total} kcal`);
  expect(answer).toContain(`${oil.kcal} kcal`);
  expect(answer).toContain(`${Math.round((total - oil.kcal) / 2)} kcal`);
});

it('counts the rice meals compared in the thịt kho trứng title', () => {
  const page = FOOD_PAGES['thit-kho-trung'];
  const meals = page.capture.variants.filter(({ ingredients }) =>
    ingredients.some(({ name }) => /^Cơm( |$)/u.test(name))
  );
  expect(page.metaTitle(kcalSpan(page.capture, 'vi'))).toBe(
    `Cơm thịt kho trứng bao nhiêu calo? So sánh ${meals.length} khẩu phần`
  );
});

it('counts one teaspoon of oil for the whole pan of three eggs', () => {
  const page = FOOD_PAGES['trung-chien'];
  const pair = page.capture.variants.find(({ key }) => key === 'khong-dau');
  const oil = page.capture.variants
    .find(({ key }) => key === 'mot-qua')
    ?.ingredients.find(({ name }) => name === 'Dầu ăn');
  assert(pair);
  assert(oil);
  const answer = page.answers?.find(
    ({ question }) => question === '3 quả trứng chiên bao nhiêu calo?'
  )?.answer;
  const three = Math.round((mealKcal(pair) * 3) / 2);
  expect(answer).toContain(`${three} calo`);
  expect(answer).toContain(`${three + oil.kcal} calo`);
  expect(answer).toContain(`${mealKcal(pair) * 2} calo`);
});

it('keeps the yogurt, berries and honey when halving the parfait granola', () => {
  const page = FOOD_PAGES['greek-yogurt-parfait'];
  const cup = page.capture.variants.find(({ key }) => key === 'coffee-shop');
  assert(cup);
  const granola = cup.ingredients.find(({ name }) => name === 'Granola');
  assert(granola);
  const grams = cup.ingredients.reduce((sum, item) => sum + item.grams, 0);
  const { protein, carbs, fat } = cup.dishes[0];
  const answer = page.answers?.find(({ question }) =>
    question.includes('nutrition facts')
  )?.answer;
  expect(answer).toContain(`${grams} g coffee shop parfait`);
  expect(answer).toContain(`${mealKcal(cup)} kcal`);
  expect(answer).toContain(
    `${protein} g of protein, ${carbs} g of carbs and ${fat} g of fat`
  );
  expect(answer).toContain(`${granola.grams / 2} g`);
  expect(answer).toContain(
    `${Math.round(mealKcal(cup) - granola.kcal / 2)} kcal`
  );
});

it('compares the large falafel wrap with and without hummus and tahini', () => {
  const page = FOOD_PAGES['falafel-wrap'];
  const shop = page.capture.variants.find(({ key }) => key === 'shop');
  assert(shop);
  const hummus = shop.ingredients.find(({ name }) => name === 'Hummus');
  const tahini = shop.ingredients.find(({ name }) => name === 'Tahini sauce');
  assert(hummus && tahini);
  const answer = page.answers?.find(({ question }) =>
    question.includes('large falafel wrap')
  )?.answer;
  const total = mealKcal(shop);
  expect(answer).toContain(`${total} kcal`);
  expect(answer).toContain(`${total - hummus.kcal - tahini.kcal} kcal`);
});

it('splits the restaurant mac and cheese evenly between two people', () => {
  const page = FOOD_PAGES['mac-and-cheese'];
  const bowl = page.capture.variants.find(({ key }) => key === 'restaurant');
  assert(bowl);
  const answer = page.answers?.find(({ question }) =>
    question.includes('serving of mac and cheese')
  )?.answer;
  expect(answer).toContain(`${Math.round(mealKcal(bowl) / 2)} kcal`);
  expect(answer).toContain(`${bowl.dishes[0].protein / 2} g of protein`);
});

it('compares just the beef in the two bún riêu bò bowls', () => {
  const page = FOOD_PAGES['bun-rieu'];
  const answer = page.answers?.find(({ question }) =>
    question.includes('bún riêu bò')
  )?.answer;
  const [regular, special] = ['day-du', 'dac-biet'].map((key) => {
    const bowl = page.capture.variants.find((meal) => meal.key === key);
    assert(bowl);
    const beef = bowl.ingredients.find(({ name }) => name === 'Bắp bò');
    assert(beef);
    expect(answer).toContain(`${beef.grams} g bắp bò`);
    expect(answer).toContain(`${mealKcal(bowl)} calo`);
    return beef.kcal;
  });
  expect(answer).toContain(`${special - regular} calo`);
});

it('subtracts only half the bread from the egg and pate bánh mì chảo', () => {
  const page = FOOD_PAGES['banh-mi-chao'];
  const pan = page.capture.variants.find(({ key }) => key === 'trung-pate');
  assert(pan);
  const bread = pan.ingredients.find(({ name }) => name === 'Bánh mì');
  assert(bread);
  const answer = page.answers?.find(({ question }) =>
    question.includes('1 suất bánh mì chảo')
  )?.answer;
  expect(answer).toContain(`${mealKcal(pan)} calo`);
  expect(answer).toContain(`${mealKcal(pan) - bread.kcal / 2} calo`);
});

it('compares the same mì Quảng gà bowl with half or all of the cracker', () => {
  const page = FOOD_PAGES['mi-quang'];
  const meal = page.capture.variants.find(({ key }) => key === 'ga-ta');
  assert(meal);
  const [bowl, cracker] = meal.dishes.map((dish) => dish.calories);
  const answer = page.answers?.find(
    ({ question }) => question === '1 tô mì Quảng gà bao nhiêu calo?'
  )?.answer;
  expect(answer).toContain(`${bowl} calo`);
  expect(answer).toContain(`${bowl + cracker / 2} calo`);
  expect(answer).toContain(`${bowl + cracker} calo`);
});

it('scales the frozen lasagna tray to 100 g and half a tray', () => {
  const page = FOOD_PAGES.lasagna;
  const tray = page.capture.variants.find(({ key }) => key === 'frozen');
  assert(tray);
  const grams = tray.ingredients.reduce((sum, part) => sum + part.grams, 0);
  const kcal = mealKcal(tray);
  const answer = page.answers?.find(({ question }) =>
    question.includes(`${grams} g`)
  )?.answer;
  expect(answer).toContain(`${kcal} kcal`);
  expect(answer).toContain(
    `${Math.round((kcal * 100) / grams)} kcal per 100 g`
  );
  expect(answer).toContain(`${Math.round(kcal / 2)} kcal`);
});

it('compares the macros of the meal prep and halal cart orders', () => {
  const page = FOOD_PAGES['chicken-and-rice'];
  const answer = page.answers?.find(({ question }) =>
    question.includes('chicken and rice macros')
  )?.answer;
  for (const key of ['meal-prep', 'halal-cart']) {
    const meal = page.capture.variants.find((variant) => variant.key === key);
    assert(meal);
    const { protein, carbs, fat } = meal.dishes[0];
    expect(answer).toContain(
      `${protein} g of protein, ${carbs} g of carbs and ${fat} g of fat`
    );
  }
});

it('keeps the same restaurant curry when comparing tikka masala sides', () => {
  const page = FOOD_PAGES['chicken-tikka-masala'];
  const meal = page.capture.variants.find(({ key }) => key === 'restaurant');
  assert(meal);
  const [curry, rice, naan] = meal.dishes.map((dish) => dish.calories);
  const takeaway = page.answers?.find(({ question }) =>
    question.includes('takeaway')
  )?.answer;
  expect(takeaway).toContain(`${curry + rice} kcal with rice`);
  expect(takeaway).toContain(`${curry + naan} kcal with garlic naan`);
  expect(takeaway).toContain(`${mealKcal(meal)} kcal`);
  expect(takeaway).toContain(`${Math.round(curry + rice + naan / 2)} kcal`);
});

/** A capture whose meals total the given kcal, one dish each. */
const capture = (...kcals: number[]): FoodPageCapture => ({
  capturedAt: '2026-10-31T00:00:00Z',
  modelProfile: 'haiku',
  variants: kcals.map((calories, i) => ({
    key: `m${i}`,
    text: '',
    ingredients: [],
    dishes: [{ name: 'dish', calories, protein: 0, carbs: 0, fat: 0 }],
  })),
});

describe('kcalSpan', () => {
  it('rounds the meals out to whole hundreds', () => {
    expect(kcalSpan(capture(310, 975), 'en')).toBe('300 to 1,000');
    expect(kcalSpan(capture(400, 400), 'en')).toBe('400 to 400');
    // A meal under 100 kcal must not read as "0 to …".
    expect(kcalSpan(capture(72, 457), 'en')).toBe('70 to 500');
  });

  it('writes the span the way the page’s language does', () => {
    expect(kcalSpan(capture(310, 975), 'vi')).toBe('300 đến 1.000');
  });

  it('covers the chicken burrito page’s real meals', () => {
    expect(kcalSpan(FOOD_PAGES['chicken-burrito'].capture, 'en')).toBe(
      '300 to 1,000'
    );
  });
});

describe('medianMealKcal', () => {
  it('takes the middle meal, averaging the middle two of an even count', () => {
    expect(medianMealKcal(capture(491, 135, 334, 273))).toBe(303.5);
    expect(medianMealKcal(capture(500, 100, 300))).toBe(300);
  });
});

describe.each(FOOD_PAGE_LOCALES)('the %s hub', (locale) => {
  it('lists each of its pages exactly once, and no other locale’s', () => {
    const listed = pagesByGroup(locale).flatMap(({ pages }) =>
      pages.map((p) => p.slug)
    );
    expect([...listed].sort()).toEqual([...FOOD_SLUGS[locale]].sort());
  });

  it('relates a page to the rest of its group, never itself', () => {
    for (const page of pagesOf(locale)) {
      const related = relatedPages(page);
      expect(related.length, page.slug).toBeGreaterThan(0);
      expect(related.every((p) => p.group === page.group)).toBe(true);
      expect(related.every((p) => p.locale === locale)).toBe(true);
      expect(related.map((p) => p.slug)).not.toContain(page.slug);
    }
  });

  it('adds three similar-calorie pages from other groups', () => {
    for (const page of pagesOf(locale)) {
      const similar = similarCaloriePages(page);
      expect(similar, page.slug).toHaveLength(3);
      expect(similar.every((p) => p.group !== page.group)).toBe(true);
      expect(similar.every((p) => p.locale === locale)).toBe(true);
    }
  });

  // At least one other page links each page. Iced milk coffee (126 kcal) has
  // no dish of another group near its calories, so only its drinks sibling
  // picks it; the hub and the vi deficit calculator link it too.
  it('leaves no page unlinked by the other pages', () => {
    const inbound = new Map(FOOD_SLUGS[locale].map((slug) => [slug, 0]));
    for (const page of pagesOf(locale)) {
      for (const other of [
        ...relatedPages(page),
        ...similarCaloriePages(page),
      ]) {
        inbound.set(other.slug, (inbound.get(other.slug) ?? 0) + 1);
      }
    }
    for (const [slug, count] of inbound) {
      expect(count, slug).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('sourcesOf', () => {
  it('names each food table the meals used, once', () => {
    expect(sourcesOf(FOOD_PAGES['chicken-burrito'])).toBe(
      'USDA FoodData Central and FAO/INFOODS'
    );
  });
});

describe('slugs', () => {
  it('accepts a page in its own locale and rejects anything else', () => {
    expect(isFoodSlug('en', 'chicken-burrito')).toBe(true);
    expect(isFoodSlug('en', 'pho')).toBe(true);
    expect(isFoodSlug('en', 'pho-bo')).toBe(false);
    expect(isFoodSlug('vi', 'pho-bo')).toBe(true);
    expect(isFoodSlug('vi', 'pho')).toBe(false);
    expect(isFoodSlug('en', 'toString')).toBe(false);
    expect(isFoodLocale('vi')).toBe(true);
    expect(isFoodLocale('toString')).toBe(false);
  });

  it('gives every slug one locale', () => {
    expect(new Set(ALL_SLUGS).size).toBe(ALL_SLUGS.length);
    expect(foodLocaleOf('pho')).toBe('en');
    expect(foodLocaleOf('pho-bo')).toBe('vi');
    expect(foodLocaleOf('nope')).toBeNull();
  });

  it('places a page under its locale and folder', () => {
    expect(foodPagePath('en', 'chicken-burrito')).toBe(
      '/en/calories/chicken-burrito'
    );
    expect(foodPagePath('vi', 'com-tam-suon')).toBe(
      '/vi/calories/com-tam-suon'
    );
    expect(foodHubPath('en')).toBe('/en/calories');
    expect(foodHubPath('vi')).toBe('/vi/calories');
  });
});

/**
 * The English pages as they shipped before Vietnamese existed (#514): their
 * slugs, order and the words around them must not move.
 */
describe('the English pages stay as published', () => {
  it('keeps the 50 slugs in their order', () => {
    expect(FOOD_SLUGS.en).toHaveLength(50);
    expect(FOOD_SLUGS.en.slice(0, 3)).toEqual([
      'avocado-toast',
      'eggs-benedict',
      'pancakes',
    ]);
    expect(FOOD_SLUGS.en.at(-1)).toBe('chicken-noodle-soup');
  });

  it('keeps the hub and page wording', () => {
    const en = FOOD_PAGE_CHROME.en;
    expect(en.hub.title(50)).toBe(
      'Calories in 50 Everyday Meals, Logged for Real'
    );
    expect(en.hub.description(50)).toBe(
      'How many calories are in a burrito, a poke bowl or pad thai? 50 everyday meals, each logged in Kallo four ways, with the ingredients that move the number.'
    );
    expect(en.hub.heading).toBe('Calories in everyday meals');
    expect(en.formatDate(new Date('2026-11-01T06:22:00.877Z'))).toBe(
      'Nov 1, 2026'
    );
    expect(en.loggedOn('Nov 1, 2026')).toBe('Logged in Kallo on Nov 1, 2026');
    expect(en.sourcesBody('Nov 1, 2026', 'USDA FoodData Central')).toBe(
      'Each meal above was typed into Kallo once, on Nov 1, 2026. Kallo split it into ingredients, estimated the grams, and took calories and macros from USDA FoodData Central.'
    );
    expect(`${en.browse.before}${en.browse.link(50)}${en.browse.after}`).toBe(
      'Or browse all 50 meals.'
    );
    expect([en.movesHeading, en.sourcesHeading, en.moreHeading]).toEqual([
      'What moves the number',
      'Where these numbers come from',
      'More meals',
    ]);
    expect(en.footerLink).toBe('Calories in meals');
  });

  it('keeps its groups and their order', () => {
    expect(Object.values(FOOD_GROUPS.en)).toEqual([
      'Breakfast',
      'Burgers, sandwiches and wraps',
      'Mexican',
      'Pizza and pasta',
      'Asian',
      'Curries and chili',
      'Salads',
      'Chicken and comfort food',
    ]);
  });
});

describe('switchedFoodPath', () => {
  it("sends a dish with no twin to the other locale's hub", () => {
    expect(switchedFoodPath('/calories/pho-bo', 'en')).toBe('/calories');
    expect(switchedFoodPath('/calories/pad-thai', 'vi')).toBe('/calories');
  });

  it('keeps every other path, including the hubs and non-food pages', () => {
    expect(switchedFoodPath('/calories', 'vi')).toBe('/calories');
    expect(switchedFoodPath('/tools/bmi-calculator', 'vi')).toBe(
      '/tools/bmi-calculator'
    );
    expect(switchedFoodPath('/docs/overview', 'en')).toBe('/docs/overview');
  });
});
