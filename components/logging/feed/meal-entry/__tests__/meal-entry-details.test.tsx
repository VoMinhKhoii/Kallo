// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { MealItem } from '@/lib/core/types/meal';
import { recalculateTotals } from '@/lib/domain/meals/quantity-recalculation';
import { MealEntryDetails } from '../meal-entry-details';

const items: MealItem[] = [
  {
    id: 'item-1',
    name: 'Rice',
    quantity: 200,
    unit: 'g',
    macros: { calories: 121.4, protein: 10.5, carbs: 3.3, fat: 8.4 },
  },
  {
    id: 'item-2',
    name: 'Pork',
    quantity: 150,
    unit: 'g',
    macros: { calories: 291.3, protein: 20.5, carbs: 30.3, fat: 8.3 },
  },
  {
    id: 'item-3',
    name: 'Soup',
    quantity: 250,
    unit: 'g',
    macros: { calories: 46.4, protein: 1.2, carbs: 5.4, fat: 7.8 },
  },
];

describe('MealEntryDetails', () => {
  it('shows dish rows that add up to the Total row (TC7)', () => {
    render(
      <MealEntryDetails
        items={items}
        totals={recalculateTotals(items)}
        showTotal
      />
    );
    expect(screen.getByText('122 kcal')).toBeInTheDocument();
    expect(screen.getByText('291 kcal')).toBeInTheDocument();
    expect(screen.getByText('46 kcal')).toBeInTheDocument();
    expect(screen.getByText('459 kcal')).toBeInTheDocument();
    expect(screen.queryByText('121 kcal')).not.toBeInTheDocument();
    expect(screen.getByText('F:9g')).toBeInTheDocument();
    expect(screen.getAllByText('F:8g')).toHaveLength(2);
  });
});
