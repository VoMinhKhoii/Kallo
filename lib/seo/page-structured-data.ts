import {
  MEAL_DATA_CSV_PATH,
  MEAL_DATA_JSON_PATH,
  MEAL_DATA_LICENSE,
} from '@/lib/seo/meal-data/path';
import { SITE_URL } from '@/lib/seo/site';

/**
 * JSON-LD for the public food, calculator and data pages. The landing page's
 * full Organization node lives in `structured-data.ts`; here each page points
 * at it by `@id`, so a crawler reads one publisher across the whole site.
 *
 * Only what the page itself shows goes in. No `Recipe` or
 * `NutritionInformation`: these are logged meals, not recipes, and marking
 * them up as one is the kind of mismatch Google issues manual actions for.
 */
const PUBLISHER = {
  '@type': 'Organization',
  '@id': `${SITE_URL}/#organization`,
  name: 'Kallo',
  url: SITE_URL,
};

interface Crumb {
  name: string;
  /** Left off the last crumb: it is the page itself. */
  path?: string;
}

/** Kallo, then the trail, as Google's breadcrumb result reads it. */
function breadcrumb(locale: string, trail: Crumb[]) {
  const crumbs: Crumb[] = [{ name: 'Kallo', path: `/${locale}` }, ...trail];
  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(({ name, path }, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name,
      ...(path ? { item: `${SITE_URL}${path}` } : {}),
    })),
  };
}

/** A food page: a dated article, in the trail Kallo > hub > dish. */
export function foodPageStructuredData({
  locale,
  url,
  title,
  description,
  hubName,
  hubPath,
  name,
  capturedAt,
  publishedAt,
}: {
  locale: string;
  url: string;
  title: string;
  description: string;
  hubName: string;
  /** With the locale: `/en/calories`. */
  hubPath: string;
  name: string;
  capturedAt: string;
  publishedAt?: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumb(locale, [{ name: hubName, path: hubPath }, { name }]),
      {
        '@type': 'Article',
        headline: title,
        description,
        url,
        mainEntityOfPage: url,
        inLanguage: locale,
        datePublished: publishedAt ?? capturedAt,
        dateModified: capturedAt,
        author: PUBLISHER,
        publisher: PUBLISHER,
      },
    ],
  };
}

/** A hub: the trail, and the pages it lists in order. */
export function hubStructuredData({
  locale,
  name,
  items,
}: {
  locale: string;
  name: string;
  items: { name: string; url: string }[];
}) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumb(locale, [{ name }]),
      {
        '@type': 'ItemList',
        name,
        numberOfItems: items.length,
        itemListElement: items.map((item, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          ...item,
        })),
      },
    ],
  };
}

/** A calculator: free, in the browser, no account. */
export function toolStructuredData({
  locale,
  url,
  name,
  description,
  hubName,
  hubPath,
}: {
  locale: string;
  url: string;
  name: string;
  description: string;
  hubName: string;
  /** With the locale: `/en/tools`. */
  hubPath: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumb(locale, [{ name: hubName, path: hubPath }, { name }]),
      {
        '@type': 'WebApplication',
        name,
        description,
        url,
        inLanguage: locale,
        applicationCategory: 'HealthApplication',
        operatingSystem: 'Any',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        publisher: PUBLISHER,
      },
    ],
  };
}

/** The data page and its reusable observations, for Google Dataset Search. */
export function mealDataStructuredData({
  locale,
  url,
  name,
  description,
  first,
  last,
}: {
  locale: string;
  url: string;
  name: string;
  description: string;
  /** The capture window, as ISO strings. */
  first: string;
  last: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumb(locale, [{ name }]),
      {
        '@type': 'Dataset',
        license: MEAL_DATA_LICENSE,
        distribution: [
          {
            '@type': 'DataDownload',
            encodingFormat: 'text/csv',
            contentUrl: `${SITE_URL}${MEAL_DATA_CSV_PATH}`,
          },
          {
            '@type': 'DataDownload',
            encodingFormat: 'application/json',
            contentUrl: `${SITE_URL}${MEAL_DATA_JSON_PATH}`,
          },
        ],
        name,
        description,
        url,
        inLanguage: locale,
        isAccessibleForFree: true,
        temporalCoverage: `${first.slice(0, 10)}/${last.slice(0, 10)}`,
        variableMeasured: ['Energy (kcal)', 'Protein', 'Carbohydrate', 'Fat'],
        creator: PUBLISHER,
      },
    ],
  };
}

/**
 * An alternatives page: a dated article in the trail Kallo > page. No
 * `SoftwareApplication` nodes for the apps it lists and no ratings: the page
 * states facts about other companies' apps, it does not review them.
 */
export function alternativesStructuredData({
  locale,
  url,
  title,
  description,
  publishedOn,
  checkedOn,
}: {
  locale: string;
  url: string;
  title: string;
  description: string;
  /** The day the page first went out, `YYYY-MM-DD`. */
  publishedOn: string;
  /** The day the facts were last checked, `YYYY-MM-DD`. */
  checkedOn: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumb(locale, [{ name: title }]),
      {
        '@type': 'Article',
        headline: title,
        description,
        url,
        mainEntityOfPage: url,
        inLanguage: locale,
        datePublished: publishedOn,
        dateModified: checkedOn,
        author: PUBLISHER,
        publisher: PUBLISHER,
      },
    ],
  };
}
