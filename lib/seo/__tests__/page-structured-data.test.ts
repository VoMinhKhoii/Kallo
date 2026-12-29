import { describe, expect, it } from 'vitest';
import { FOOD_PAGES } from '@/lib/seo/food-pages/pages';
import {
  foodPageStructuredData,
  hubStructuredData,
  mealDataStructuredData,
  toolStructuredData,
} from '@/lib/seo/page-structured-data';

type Node = Record<string, unknown>;
const nodes = (data: { '@graph': object[] }) => data['@graph'] as Node[];
const typed = (data: { '@graph': object[] }, type: string) =>
  nodes(data).find((node) => node['@type'] === type) as Node;

const food = foodPageStructuredData({
  locale: 'en',
  url: 'https://kallo.fit/en/calories/pad-thai',
  title: 'How many calories are in pad thai?',
  description: 'About 400 to 900 kcal.',
  hubName: 'Calories in meals',
  hubPath: '/en/calories',
  name: 'Pad thai',
  capturedAt: '2026-11-01T10:00:00.000Z',
});

describe('page structured data', () => {
  it('gives a food page a breadcrumb whose last crumb has no URL', () => {
    const items = typed(food, 'BreadcrumbList').itemListElement as Node[];
    expect(items.map((item) => item.name)).toEqual([
      'Kallo',
      'Calories in meals',
      'Pad thai',
    ]);
    expect(items[1].item).toBe('https://kallo.fit/en/calories');
    expect(items[2]).not.toHaveProperty('item');
  });

  it('dates a food page by its capture and credits one publisher', () => {
    const article = typed(food, 'Article');
    expect(article.datePublished).toBe(article.dateModified);
    expect(article.dateModified).toBe('2026-11-01T10:00:00.000Z');
    expect(article.publisher).toMatchObject({
      '@id': 'https://kallo.fit/#organization',
    });
  });

  it('keeps the original publication date when soup is recaptured', () => {
    const page = FOOD_PAGES['chicken-noodle-soup'];
    const data = foodPageStructuredData({
      locale: page.locale,
      url: 'https://kallo.fit/en/calories/chicken-noodle-soup',
      title: page.title,
      description: page.description('100 to 500'),
      hubName: 'Calories in meals',
      hubPath: '/en/calories',
      name: page.name,
      capturedAt: page.capture.capturedAt,
      publishedAt: page.publishedAt,
    });
    expect(typed(data, 'Article')).toMatchObject({
      datePublished: '2026-11-01T06:25:24.020Z',
      dateModified: page.capture.capturedAt,
    });
  });

  it('never marks a logged meal up as a recipe', () => {
    expect(JSON.stringify(food)).not.toMatch(/Recipe|NutritionInformation/);
  });

  it('numbers a hub list from 1', () => {
    const hub = hubStructuredData({
      locale: 'vi',
      name: 'Calo',
      items: [{ name: 'Phở', url: 'https://kallo.fit/vi/calories/pho-bo' }],
    });
    const list = typed(hub, 'ItemList');
    expect(list.numberOfItems).toBe(1);
    expect((list.itemListElement as Node[])[0].position).toBe(1);
  });

  it('marks a calculator free', () => {
    const tool = toolStructuredData({
      locale: 'en',
      url: 'https://kallo.fit/en/tools/bmi-calculator',
      name: 'BMI calculator',
      description: 'd',
      hubName: 'Calculators',
      hubPath: '/en/tools',
    });
    expect(typed(tool, 'WebApplication').isAccessibleForFree).toBe(true);
  });

  it.each(['en', 'vi'])(
    'licenses the %s data page and links both downloads',
    (locale) => {
      const dataset = typed(
        mealDataStructuredData({
          locale,
          url: 'https://kallo.fit/en/data/meal-calorie-variation',
          name: 'n',
          description: 'd',
          first: '2026-11-01T10:00:00.000Z',
          last: '2026-11-02T10:00:00.000Z',
        }),
        'Dataset'
      );
      expect(dataset.temporalCoverage).toBe('2026-11-01/2026-11-02');
      expect(dataset.license).toBe(
        'https://creativecommons.org/licenses/by/4.0/'
      );
      expect(dataset.distribution).toEqual([
        {
          '@type': 'DataDownload',
          encodingFormat: 'text/csv',
          contentUrl: 'https://kallo.fit/data/meal-calorie-variation.csv',
        },
        {
          '@type': 'DataDownload',
          encodingFormat: 'application/json',
          contentUrl: 'https://kallo.fit/data/meal-calorie-variation.json',
        },
      ]);
    }
  );
});
