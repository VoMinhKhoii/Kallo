import { render } from '@testing-library/react';
import { cloneElement, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: () => (key: string) => key,
}));
vi.mock('recharts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('recharts')>()),
  ResponsiveContainer: ({ children }: { children: ReactElement }) =>
    cloneElement(children as ReactElement<{ width: number; height: number }>, {
      width: 340,
      height: 248,
    }),
}));

import { MacroTrendChart } from '../macro-trend-chart';

const DAY_MS = 86_400_000;

function weeksFrom(start: string) {
  const startMs = Date.parse(`${start}T00:00:00.000Z`);
  const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  return Array.from({ length: 13 }, (_, index) => ({
    index,
    startDate: iso(startMs + index * 7 * DAY_MS),
    endDate: iso(startMs + (index * 7 + 6) * DAY_MS),
    protein: 480,
    carbohydrate: 700,
    fat: 600,
    excluded: false,
  }));
}

function monthLabels(start: string) {
  const { container } = render(
    <MacroTrendChart
      points={weeksFrom(start)}
      maxY={1780}
      unit="week"
      todayIndex={-1}
      selectedIndex={null}
      onSelect={() => {}}
    />
  );
  return Array.from(container.querySelectorAll('.recharts-xAxis text'))
    .map((node) => node.textContent)
    .filter(Boolean);
}

describe('MacroTrendChart month labels', () => {
  beforeEach(() => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: Element) {
        return new DOMRect(0, 0, (this.textContent?.length ?? 0) * 9, 12);
      }
    );
  });
  afterEach(() => vi.restoreAllMocks());

  it('drops a sliver month that would touch the next one', () => {
    expect(monthLabels('2026-09-26')).toEqual(['Oct', 'Nov', 'Dec']);
  });

  it('keeps the first month when it has room', () => {
    expect(monthLabels('2026-02-02')).toEqual(['Feb', 'Mar', 'Apr']);
  });
});
