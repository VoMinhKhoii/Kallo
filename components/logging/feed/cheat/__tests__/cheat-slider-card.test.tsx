// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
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
