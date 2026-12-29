import type { FoodContent } from '../../types';

export const food: FoodContent = {
  group: 'comfort',
  meals: [
    {
      key: 'chip-shop',
      label: 'Chip shop, large, tartar sauce',
      text: 'Fish and chips from a chip shop (large battered cod + large portion of chips) with tartar sauce',
    },
    {
      key: 'mushy-peas',
      label: 'Haddock with mushy peas',
      text: 'Fish and chips (battered haddock + regular portion of chips + mushy peas)',
    },
    {
      key: 'small',
      label: 'Small, no sauce',
      text: 'Small fish and chips (small battered cod + small portion of chips), no sauce',
    },
    {
      key: 'oven',
      label: 'Homemade, oven-baked',
      text: 'Homemade fish and chips (150g breaded cod baked in the oven + 200g oven chips) with ketchup',
    },
  ],
  copy: {
    name: 'Fish and chips',
    title: 'How many calories are in fish and chips?',
    metaTitle: (span) =>
      `Calories in Fish and Chips: ${span} kcal (4 Real Examples)`,
    description: (span) =>
      `From about ${span} kcal. Four portions of fish and chips: a large chip shop meal, haddock with mushy peas, a small portion and a homemade oven-baked one.`,
    lead: (span) =>
      `About ${span} kcal. The fish is lean; the batter, the frying oil and the size of the chips portion are what count. Four typical portions, each typed into Kallo the way people describe them.`,
    breakdownOf: 'chip-shop',
    breakdownLead:
      'At the chip shop, the large portion of chips is the biggest line at 418 kcal, more than the fish. The batter adds 178.',
    answers: [
      {
        question: 'How many carbs are in fish and chips?',
        answer:
          'About 35 to 116 g of carbs a portion in the four meals here, and the chips are the biggest share. The large chip shop portion has 111 g, 64 of it from the chips. The oven-baked one at home has 49 g and the small portion 35 g.',
      },
      {
        question: 'How many calories are in a fish supper?',
        answer:
          'A fish supper is the Scottish name for fish and chips from the chip shop, so the numbers above apply. Battered haddock with regular chips and mushy peas is about 860 kcal, and a large cod and chips with tartar sauce about 1,030. A small one with no sauce is about 410.',
      },
    ],
    tryLine:
      'Type yours the way you would say it, like “small cod and chips, mushy peas, no sauce”, and Kallo works out the rest.',
  },
};
