import type { FoodContent } from '../../types';

export const food: FoodContent = {
  group: 'breakfast',
  meals: [
    {
      key: 'coffee-shop',
      label: 'Coffee shop parfait',
      text: 'Greek yogurt parfait from a coffee shop (vanilla Greek yogurt + granola + mixed berries + honey)',
    },
    {
      key: 'full-fat',
      label: 'Full-fat yogurt, granola, honey',
      text: '200g full-fat Greek yogurt + 30g granola + 1 tablespoon honey + blueberries',
    },
    {
      key: 'nonfat',
      label: 'Nonfat, no granola',
      text: '170g nonfat Greek yogurt + strawberries + 1 tablespoon chia seeds, no granola',
    },
    {
      key: 'walnuts',
      label: 'Walnuts, banana, maple syrup',
      text: 'Greek yogurt bowl (150g 2% Greek yogurt + a handful of walnuts + 1 sliced banana + a drizzle of maple syrup)',
    },
  ],
  copy: {
    name: 'Greek yogurt parfait',
    title: 'How many calories are in a Greek yogurt parfait?',
    metaTitle: (span) =>
      `Calories in a Greek Yogurt Parfait: ${span} kcal (4 Real Examples)`,
    description: (span) =>
      `From about ${span} kcal. Four Greek yogurt bowls, full-fat, nonfat and from a coffee shop, broken down by yogurt, granola and toppings.`,
    lead: (span) =>
      `About ${span} kcal. Which yogurt you pick matters, and so does the granola on top. Four typical yogurt bowls, each typed into Kallo the way people describe them.`,
    breakdownOf: 'coffee-shop',
    breakdownLead:
      'The 30 g of granola adds 147 kcal, slightly more than the 143 kcal in 150 g of vanilla Greek yogurt.',
    answers: [
      {
        question: 'What are the nutrition facts for a Greek yogurt parfait?',
        answer:
          'The 250 g coffee shop parfait has about 353 kcal, with 19 g of protein, 44 g of carbs and 12 g of fat. If you use half the granola (15 g) and keep the same amount of yogurt, berries and honey, the parfait comes to about 280 kcal.',
      },
    ],
    tryLine:
      'Type yours the way you would say it, like “Greek yogurt, a handful of granola, some berries”, and Kallo works out the rest.',
  },
};
