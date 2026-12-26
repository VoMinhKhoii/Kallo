// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ScreenBodyMetrics } from '../screen-body-metrics';

const baseDefaults = {
  biologicalSex: 'male' as const,
  weightKg: 70,
  heightCm: 175,
  age: 30,
  activityLevel: 'moderate' as const,
  aggression: 0.5,
  carbSplit: 'moderate_carb' as const,
  deficitOverride: null,
};

describe('ScreenBodyMetrics', () => {
  it('keeps maintenance compact by hiding the aggression control', () => {
    render(
      <ScreenBodyMetrics
        defaultValues={{ ...baseDefaults, goal: 'maintaining' }}
        onChange={vi.fn()}
      />
    );

    expect(
      screen.queryByText('bodyMetrics.aggression')
    ).not.toBeInTheDocument();
    expect(screen.getByText('bodyMetrics.macroSummary')).toBeInTheDocument();
  });

  it('still shows the aggression control for cutting goals', () => {
    render(
      <ScreenBodyMetrics
        defaultValues={{ ...baseDefaults, goal: 'cutting' }}
        onChange={vi.fn()}
      />
    );

    expect(screen.getByText('bodyMetrics.aggression')).toBeInTheDocument();
  });

  it.each([
    {
      name: 'the full pace when the target is above the minimum',
      body: {},
      goal: 'cutting' as const,
      line: 'Translates to a ~880 kcal/day deficit.',
    },
    {
      name: 'only the deficit left above the minimum',
      body: { biologicalSex: 'female' as const, weightKg: 50, heightCm: 155 },
      goal: 'cutting' as const,
      line: 'Translates to a ~595 kcal/day deficit.',
    },
    {
      name: 'no deficit when maintenance is below the minimum',
      body: {
        biologicalSex: 'female' as const,
        weightKg: 40,
        heightCm: 145,
        age: 60,
        activityLevel: 'sedentary' as const,
      },
      goal: 'cutting' as const,
      line: 'Translates to a ~0 kcal/day deficit.',
    },
    {
      name: 'the full pace when gaining',
      body: { biologicalSex: 'female' as const, weightKg: 50, heightCm: 155 },
      goal: 'bulking' as const,
      line: 'Translates to a ~880 kcal/day surplus.',
    },
  ])('shows $name', ({ body, goal, line }) => {
    const onChange = vi.fn();
    render(
      <ScreenBodyMetrics
        defaultValues={{ ...baseDefaults, ...body, goal, aggression: 0.8 }}
        onChange={onChange}
      />
    );

    expect(screen.getByText(/^Translates to a/)).toHaveTextContent(line);
    const [[{ tdeeKcal, calorieTarget }]] = onChange.mock.calls.slice(-1);
    expect(line).toContain(`~${Math.abs(tdeeKcal - calorieTarget)} kcal`);
  });
});
