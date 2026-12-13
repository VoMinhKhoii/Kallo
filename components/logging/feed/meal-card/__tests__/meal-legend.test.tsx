import { act, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MealLegend } from '../meal-legend';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('drops all three icons before wrapping an estimate and restores them on resize', () => {
  let resize: () => void;
  const disconnect = vi.fn();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resize = callback;
      }
      observe = vi.fn();
      disconnect = disconnect;
    }
  );
  const { container, unmount } = render(
    <MealLegend
      approximate
      nutrition={{
        caloriesKcal: 1400,
        proteinG: 81,
        carbohydrateG: 112,
        fatG: 48,
      }}
    />
  );
  const values = ['P 81g', 'C 112g', 'F 48g', '≈ 1,400 kcal'].map((label) =>
    screen.getByText(label)
  );
  const row = values[3].parentElement!;
  let width = 256;
  vi.spyOn(row, 'getBoundingClientRect').mockImplementation(
    () => new DOMRect(0, 0, width, 20)
  );
  for (const [i, value] of values.entries()) {
    vi.spyOn(value, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, i === 3 ? 80 : 40, 16)
    );
  }
  for (width of [256, 311, 256]) {
    act(() => resize());
    expect(container.querySelectorAll('svg')).toHaveLength(
      width === 256 ? 0 : 3
    );
    for (const value of values) expect(value).toBeVisible();
  }
  unmount();
  expect(disconnect).toHaveBeenCalled();
});
