import type { FoodContent } from '@/lib/seo/food-pages/types';

export const food: FoodContent = {
  group: 'comfort',
  meals: [
    {
      key: 'homemade',
      label: 'Homemade, big bowl',
      text: 'Homemade chicken noodle soup, 1 big bowl (chicken + egg noodles + carrots + celery + broth)',
    },
    {
      key: 'canned',
      label: 'Whole 10.75 oz can',
      text: 'A whole 10.75 oz can of condensed chicken noodle soup (305 g before adding water, about 2.5 servings). I added a can of water and ate it all.',
    },
    {
      key: 'deli',
      label: 'Deli, with a buttered roll',
      text: 'A bowl of chicken noodle soup from the deli with shredded cooked chicken breast, egg noodles, carrots and celery in broth. A small bread roll with a pat of butter on the side.',
    },
    {
      key: 'high-protein',
      label: 'Lots of chicken, few noodles',
      text: 'Chicken noodle soup with lots of chicken and few noodles (150g chicken breast + 30g dry egg noodles + vegetables + broth)',
    },
  ],
  copy: {
    publishedAt: '2026-11-01T06:25:24.020Z',
    name: 'Chicken noodle soup',
    title: 'How many calories are in chicken noodle soup?',
    metaTitle: (span) =>
      `Calories in Chicken Noodle Soup: ${span} kcal (4 Real Examples)`,
    description: (span) =>
      `Chicken noodle soup has about ${span} kcal in four examples. Compare a whole 10.75 oz can with a homemade bowl and deli soup with a buttered roll.`,
    lead: (span) =>
      `About ${span} kcal across these four meals. A whole 10.75 oz can of condensed chicken noodle soup comes to 148 kcal for about 2.5 servings. Adding water changes the volume but adds no calories. The big homemade bowl has 438 kcal, including 192 from egg noodles.`,
    breakdownOf: 'homemade',
    breakdownLead:
      'In the big homemade bowl, the noodles are the biggest line at 192 kcal. The broth adds 105.',
    tryLine:
      'Type yours the way you would say it, like “a big bowl of chicken noodle soup, mostly chicken, few noodles”, and Kallo works out the rest.',
  },
};
