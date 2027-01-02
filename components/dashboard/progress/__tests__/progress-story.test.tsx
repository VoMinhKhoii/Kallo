// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ProgressStory } from '@/components/dashboard/progress/progress-story';
import type { WeightSummaryData } from '@/lib/core/types/weight';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('@/components/dashboard/progress/weight-chart/weight-chart', () => ({
  WeightChart: () => null,
}));
vi.mock('@/components/dashboard/progress/weight-log-dialog', () => ({
  WeightLogDialog: () => null,
}));

const show = (currentWeight: number) =>
  render(
    <ProgressStory
      range="30d"
      todayDate="2027-01-02"
      weightSummary={
        {
          weights: [74.2, 74],
          weightDates: ['2026-12-10', '2026-12-20'],
          periodStartWeight: 74.2,
          currentWeight,
        } as WeightSummaryData
      }
    />
  );

it('shows the change when the chart ends on the current weight', () => {
  show(74);
  expect(screen.getByText('↓ 0.2')).toBeTruthy();
});

it('shows no change when the current weight is not on the chart', () => {
  show(70);
  expect(screen.queryByText(/[↑↓]/)).toBeNull();
});
