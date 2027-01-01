// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { CheatSliderSpec } from '@/lib/core/types/cheat';
import { CheatSliderCard } from '../cheat-slider-card';

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: () => (key: string) => key,
}));

it('only announces the saving card as busy while other choices are locked', () => {
  const spec: CheatSliderSpec = {
    sliders: [],
    mealSlot: 'dinner',
    confidence: 'medium',
  };
  const question = {
    ...spec,
    clarifyingQuestion: { prompt: 'Which?', options: ['A', 'B'] },
  };
  const timestamp = new Date();
  render(
    <>
      <CheatSliderCard
        spec={spec}
        timestamp={timestamp}
        confirmation="saving"
      />
      <CheatSliderCard
        spec={spec}
        timestamp={timestamp}
        confirmation="locked"
      />
      <CheatSliderCard
        spec={question}
        timestamp={timestamp}
        confirmation="locked"
      />
    </>
  );
  const buttons = screen.getAllByRole('button');
  expect(buttons).toHaveLength(4);
  for (const button of buttons) expect(button).toBeDisabled();
  expect(screen.getAllByRole('button', { busy: true })).toEqual([buttons[0]]);
});

afterEach(() => vi.unstubAllGlobals());

it('keeps the slider touch target separate from the sheet drag gesture', () => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
  render(
    <CheatSliderCard
      timestamp={new Date()}
      confirmation="idle"
      spec={{
        mealSlot: null,
        confidence: 'medium',
        sliders: [
          {
            key: 'carbs',
            label: 'Rice',
            defaultLevel: 4,
            anchors: [
              { level: 0, label: 'None', carbohydrateG: 0 },
              { level: 10, label: 'Two bowls', carbohydrateG: 100 },
            ],
          },
        ],
      }}
    />
  );
  expect(
    screen.getByRole('slider').closest('[data-vaul-no-drag]')
  ).not.toBeNull();
});
