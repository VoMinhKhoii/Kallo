#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CLDR = '49.1.0';
const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../..'
);
const COUNTRIES = 'apps/mobile-flutter/lib/shared/data/countries.dart';
const WEB_TABLE = 'lib/core/regional/regions.json';
const DART_TABLE = 'apps/mobile-flutter/lib/shared/regional/regions.dart';

async function cldr(pkg, file) {
  const url = `https://cdn.jsdelivr.net/npm/${pkg}@${CLDR}/${file}`;
  const response = await fetch(url);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.json();
}

async function writesMonthFirst(code) {
  const locale = `en-${code}`;
  const data = await cldr(
    'cldr-dates-full',
    `main/${locale}/ca-gregorian.json`
  );
  if (!data && code !== 'US') return false;
  if (!data) return true;
  const { availableFormats } =
    data.main[locale].dates.calendars.gregorian.dateTimeFormats;
  return availableFormats.MMMd.startsWith('M');
}

const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

const { firstDay } = (await cldr('cldr-core', 'supplemental/weekData.json'))
  .supplemental.weekData;
const { supplemental } = await cldr('cldr-core', 'supplemental/timeData.json');
const clocks = supplemental.timeData;
const source = await readFile(path.join(ROOT, COUNTRIES), 'utf8');
const countries = [
  ...source.matchAll(
    /Country\(\s*'([^']+)',\s*'[^']*',\s*'([A-Z]{2})',?\s*\)/g
  ),
];

const regions = Object.fromEntries(
  await Promise.all(
    countries.map(async ([, name, code]) => [
      name,
      {
        code,
        monthFirst: await writesMonthFirst(code),
        clock12: (clocks[code] ?? clocks['001'])._preferred.startsWith('h'),
        weekStart: WEEKDAYS.indexOf(firstDay[code] ?? firstDay['001']),
      },
    ])
  )
);

const odd = Object.entries(regions).find(
  ([, region]) => ![0, 1, 6].includes(region.weekStart)
);
if (odd)
  throw new Error(`${odd[0]} starts its week on day ${odd[1].weekStart}`);

await writeFile(
  path.join(ROOT, WEB_TABLE),
  `${JSON.stringify(regions, null, 2)}\n`
);

const rows = Object.entries(regions).map(
  ([name, region]) =>
    `  '${name}': (
    code: '${region.code}',
    monthFirst: ${region.monthFirst},
    clock12: ${region.clock12},
    weekStart: ${region.weekStart},
  ),`
);
await writeFile(
  path.join(ROOT, DART_TABLE),
  `typedef Region = ({String code, bool monthFirst, bool clock12, int weekStart});

const Map<String, Region> kRegions = {
${rows.join('\n')}
};
`
);
console.log(`${rows.length} countries from CLDR ${CLDR}`);
