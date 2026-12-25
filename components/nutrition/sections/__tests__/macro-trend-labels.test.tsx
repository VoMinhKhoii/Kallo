// @vitest-environment jsdom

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
      width: chart.width,
      height: 248,
    }),
}));

const chart = vi.hoisted(() => ({ width: 340 }));

import { MacroTrendChart } from '../macro-trend-chart';

const DAY_MS = 86_400_000;

function weeksFrom(start: string, count: number) {
  const startMs = Date.parse(`${start}T00:00:00.000Z`);
  const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  return Array.from({ length: count }, (_, index) => ({
    index,
    startDate: iso(startMs + index * 7 * DAY_MS),
    endDate: iso(startMs + (index * 7 + 6) * DAY_MS),
    protein: 480,
    carbohydrate: 700,
    fat: 600,
    excluded: false,
  }));
}

function axisLabels(start: string, count = 13) {
  const { container } = render(
    <MacroTrendChart
      points={weeksFrom(start, count)}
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
        const size = Number.parseFloat((this as HTMLElement).style.fontSize);
        const letters = this.textContent?.length ?? 0;
        return new DOMRect(0, 0, letters * 0.6 * (size || 16), 12);
      }
    );
    const computed = window.getComputedStyle.bind(window);
    vi.spyOn(window, 'getComputedStyle').mockImplementation((element) =>
      element.tagName === 'text'
        ? ({
            fontSize: `${element.getAttribute('font-size')}px`,
            letterSpacing: '0px',
          } as CSSStyleDeclaration)
        : computed(element)
    );
  });
  afterEach(() => {
    chart.width = 340;
    document.getElementById('recharts_measurement_span')?.remove();
    vi.restoreAllMocks();
  });

  it('drops a sliver month that would touch the next one', () => {
    expect(axisLabels('2026-09-26')).toEqual(['Oct', 'Nov', 'Dec']);
  });

  it('keeps the first month when it has room', () => {
    expect(axisLabels('2026-02-02')).toEqual(['Feb', 'Mar', 'Apr']);
  });

  it('keeps every week of a month on a small phone', () => {
    chart.width = 288;
    expect(axisLabels('2026-11-25', 5)).toHaveLength(5);
  });
});
