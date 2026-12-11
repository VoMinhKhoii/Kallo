import type { FoodContent } from '../../types';

export const food: FoodContent = {
  group: 'asian',
  meals: [
    {
      key: 'takeout',
      label: 'Takeout with white rice',
      text: 'Chicken stir fry from a Chinese takeout (chicken + broccoli + peppers + brown sauce) with steamed white rice',
    },
    {
      key: 'noodles',
      label: 'With egg noodles',
      text: 'Chicken stir fry with egg noodles (chicken + egg noodles + mixed vegetables + soy sauce + oil)',
    },
    {
      key: 'homemade',
      label: 'Homemade, one cup of rice',
      text: 'Homemade chicken stir fry (150g chicken breast + broccoli + snap peas + carrots + 1 tablespoon oil + soy sauce) with 1 cup of jasmine rice',
    },
    {
      key: 'no-rice',
      label: 'Thigh and bok choy, no rice',
      text: 'Chicken and vegetable stir fry, no rice (chicken thigh + bok choy + mushrooms + garlic + oyster sauce)',
    },
  ],
  copy: {
    name: 'Chicken stir fry',
    title: 'How many calories are in a chicken stir fry?',
    metaTitle: (span) =>
      `Calories in a Chicken Stir Fry: ${span} kcal (4 Real Examples)`,
    description: (span) =>
      `From about ${span} kcal. Four chicken stir fries, takeout with rice, with egg noodles, homemade with jasmine rice and a no-rice version.`,
    lead: (span) =>
      `About ${span} kcal. The vegetables add few calories. Most come from the rice or noodles, oil and sauce. Four typical stir fries, each typed into Kallo the way people describe them.`,
    breakdownOf: 'takeout',
    breakdownLead:
      'In the takeout box, the chicken and the rice are about a third each. The brown sauce adds 112 kcal.',
    answers: [
      {
        question: 'How many calories are in stir fry, with and without rice?',
        answer:
          'A chicken stir fry is about 260 to 430 kcal on its own, and 530 to 630 with a serving of rice, which adds about 200. The chicken thigh and bok choy one above is 257 kcal with no rice. The takeout one is 432 before the rice, and 112 of that is brown sauce. The vegetables hardly count: its broccoli and peppers come to 51 kcal.',
      },
    ],
    tryLine:
      'Type yours the way you would say it, like “chicken stir fry, light on the sauce, half the rice”, and Kallo works out the rest.',
  },
};
