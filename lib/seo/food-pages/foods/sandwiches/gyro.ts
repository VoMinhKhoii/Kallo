import type { FoodContent } from '../../types';

export const food: FoodContent = {
  group: 'sandwiches',
  meals: [
    {
      key: 'lamb',
      label: 'Lamb, fries inside',
      text: 'Lamb gyro from a Greek place (pita + gyro meat + tzatziki + tomato + onion + fries inside)',
    },
    {
      key: 'chicken',
      label: 'Chicken, no fries',
      text: 'Chicken gyro (pita + chicken gyro meat + tzatziki + tomato + onion), no fries',
    },
    {
      key: 'plate',
      label: 'Plate with rice and salad',
      text: 'Gyro plate (gyro meat + rice + salad with tomato, cucumber and feta + tzatziki + 1 pita)',
    },
    {
      key: 'bowl',
      label: 'Bowl, no pita',
      text: 'Chicken gyro bowl, no pita (chicken + rice + cucumber + tomato + a bit of feta + tzatziki)',
    },
  ],
  copy: {
    name: 'Gyro',
    title: 'How many calories are in a gyro?',
    metaTitle: (span) => `Calories in a Gyro: ${span} kcal (4 Real Examples)`,
    description: (span) =>
      `From about ${span} kcal. Four gyros, lamb with fries inside, chicken without fries, a gyro plate with rice and a bowl without pita.`,
    lead: (span) =>
      `About ${span} kcal. The meat, the pita and whether fries go inside decide a gyro. Four typical ones, each typed into Kallo the way people describe them.`,
    breakdownOf: 'lamb',
    breakdownLead:
      'The lamb accounts for 291 kcal, nearly half the total. The pita adds 162 kcal and the tzatziki adds 29.',
    answers: [
      {
        question: 'How many calories in a gyro with fries?',
        answer:
          'The lamb gyro has about 622 kcal, including 98 kcal for the 60 g of fries tucked inside the pita. The same wrap without those fries would be about 524 kcal. If you ordered a side of fries as well, count that portion separately.',
      },
    ],
    tryLine:
      'Type yours the way you would say it, like “chicken gyro, extra tzatziki, no fries”, and Kallo works out the rest.',
  },
};
