import assert from 'node:assert/strict';
import { expect, it } from 'vitest';
import { FOOD_PAGES, mealKcal } from '../pages';

it('counts the seasoned Indomie pack once and keeps frying oil with the egg', () => {
  const page = FOOD_PAGES['mi-goi'];
  const meal = page.capture.variants.find(({ key }) => key === 'mi-xao');
  assert(meal);
  const [pack, egg, oil] = meal.ingredients;
  expect(meal.ingredients).toHaveLength(3);
  expect(pack.name).toContain('Indomie');
  expect(pack.grams).toBe(80);
  expect(egg.name).toContain('Trứng');
  expect(oil.name).toContain('Dầu');
  const noodles = meal.dishes.find(({ name }) => name === 'Indomie Mi Goreng');
  assert(noodles);
  expect(Math.round(noodles.calories)).toBe(pack.kcal);
  const total = pack.kcal + egg.kcal + oil.kcal;
  expect(Math.round(mealKcal(meal))).toBe(total);
  const answer = page.answers?.find(
    ({ question }) => question === '1 gói mì trộn Indomie bao nhiêu calo?'
  )?.answer;
  expect(answer).toContain(`${pack.kcal} calo`);
  expect(answer).toContain(`${Math.round(noodles.calories * 2)} calo`);
  expect(page.lead('')).toContain(`${total} calo`);
});
