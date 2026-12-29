import type { FoodContent } from '../../types';

export const food: FoodContent = {
  group: 'curries',
  meals: [
    {
      key: 'restaurant',
      label: 'Restaurant, rice and garlic naan',
      text: 'Chicken tikka masala at an Indian restaurant (chicken tikka masala + basmati rice + 1 garlic naan)',
    },
    {
      key: 'rice',
      label: 'With rice, no naan',
      text: 'Chicken tikka masala with basmati rice, no naan',
    },
    {
      key: 'naan',
      label: 'With naan, no rice',
      text: 'Chicken tikka masala with 1 plain naan, no rice',
    },
    {
      key: 'homemade',
      label: 'Homemade, light cream',
      text: 'Homemade chicken tikka masala (150g chicken breast + tomato sauce + 2 tablespoons light cream + spices) with 1 cup of cooked basmati rice',
    },
  ],
  copy: {
    name: 'Chicken tikka masala',
    title: 'How many calories are in chicken tikka masala?',
    metaTitle: (span) =>
      `Calories in Chicken Tikka Masala: ${span} kcal (4 Real Examples)`,
    description: (span) =>
      `From about ${span} kcal. Four plates of chicken tikka masala, at an Indian restaurant with rice and naan, with rice only, with naan only and homemade.`,
    lead: (span) =>
      `About ${span} kcal. The curry is only part of it; rice, naan or both on the side is the bigger choice. Four typical plates, each typed into Kallo the way people describe them.`,
    breakdownOf: 'restaurant',
    breakdownLead:
      'The garlic naan comes to 299 kcal, including 37 kcal for the butter. Together, the naan and basmati rice account for 501 kcal of the 811 kcal restaurant meal.',
    answers: [
      {
        question: 'How many calories in chicken tikka masala takeaway?',
        answer:
          'Using the restaurant portions here, the curry is 310 kcal on its own, 512 kcal with rice or 609 kcal with garlic naan. With both sides, the order comes to 811 kcal. If you split the garlic naan with someone and eat all the rice and curry, your share is about 662 kcal.',
      },
      {
        question: 'Why are the rice and plain naan meals so close in calories?',
        answer:
          'The rice meal comes to 650 kcal and the plain naan meal to 644 kcal. The plain naan has 60 kcal more than the rice, but the curry served with rice has 66 kcal more than the curry served with naan. The two examples use different amounts of cream and different cooking fats.',
      },
    ],
    tryLine:
      'Type yours the way you would say it, like “chicken tikka masala, half rice, no naan”, and Kallo works out the rest.',
  },
};
