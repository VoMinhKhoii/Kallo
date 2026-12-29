import type { FoodContent } from '../../types';

export const food: FoodContent = {
  group: 'comfort',
  meals: [
    {
      key: 'meal-prep',
      label: 'Meal prep with broccoli',
      text: 'Meal prep chicken and rice (150g chicken breast + 150g cooked white rice + 100g broccoli)',
    },
    {
      key: 'halal-cart',
      label: 'Halal cart, white sauce',
      text: 'Chicken over rice from a halal cart (yellow rice + chicken + lettuce + white sauce + hot sauce)',
    },
    {
      key: 'thighs',
      label: 'Pan-fried thighs',
      text: 'Chicken and rice (2 boneless chicken thighs pan-fried in oil + 1 cup of jasmine rice)',
    },
    {
      key: 'bulk',
      label: 'Big bowl with avocado',
      text: 'Big chicken and rice bowl (200g chicken breast + 2 cups cooked rice + 1 tablespoon olive oil + half an avocado)',
    },
  ],
  copy: {
    name: 'Chicken and rice',
    title: 'How many calories are in chicken and rice?',
    metaTitle: (span) =>
      `Calories in Chicken and Rice: ${span} kcal (4 Real Examples)`,
    description: (span) =>
      `From about ${span} kcal. Four plates of chicken and rice, a meal prep box, halal cart chicken over rice, pan-fried thighs and a big bulking bowl.`,
    lead: (span) =>
      `About ${span} kcal. Kallo estimates 403 kcal for a meal prep box with broccoli and 494 kcal for chicken over rice from a halal cart. A larger bowl with two cups of rice, olive oil and half an avocado comes to 857 kcal.`,
    breakdownOf: 'meal-prep',
    breakdownLead:
      'In the meal prep box, the rice and the chicken are nearly equal at 190 and 171 kcal. The broccoli is 42.',
    answers: [
      {
        question: 'How do chicken and rice macros vary by order?',
        answer:
          'The meal prep box has 41 g of protein, 49 g of carbs and 5 g of fat. The halal cart order has 43 g of protein, 50 g of carbs and 14 g of fat. That’s just 1 g more carbs but 9 g more fat. If you left the white sauce off your order, subtract about 59 kcal for the 40 g serving in this example.',
      },
    ],
    tryLine:
      'Type yours the way you would say it, like “150g chicken breast, a cup of rice, cooked in a teaspoon of oil”, and Kallo works out the rest.',
  },
};
