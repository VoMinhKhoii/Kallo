// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { type DishRowsMeal, MealDetails } from '../meal-details';

const meal: DishRowsMeal = {
  mealItemGroups: [
    {
      name: 'Rice',
      order: 0,
      nutrition: {
        caloriesKcal: 121.4,
        proteinG: 10.5,
        carbohydrateG: 3.3,
        fatG: 8.4,
      },
    },
    {
      name: 'Pork',
      order: 1,
      nutrition: {
        caloriesKcal: 291.3,
        proteinG: 20.5,
        carbohydrateG: 30.3,
        fatG: 8.3,
      },
    },
    {
      name: 'Soup',
      order: 2,
      nutrition: {
        caloriesKcal: 46.4,
        proteinG: 1.2,
        carbohydrateG: 5.4,
        fatG: null,
      },
    },
  ],
};

describe('MealDetails', () => {
  it('shows saved dish rows that add up to the meal total', () => {
    render(
      <MealDetails
        meal={meal}
        totals={{
          caloriesKcal: 459.1,
          proteinG: 32.2,
          carbohydrateG: 39,
          fatG: 16.7,
        }}
      />
    );
    expect(screen.getByText('122 kcal')).toBeInTheDocument();
    expect(screen.getByText('291 kcal')).toBeInTheDocument();
    expect(screen.getByText('46 kcal')).toBeInTheDocument();
    expect(screen.getByText('459 kcal')).toBeInTheDocument();
    expect(screen.getByText('F:N/A')).toBeInTheDocument();
    expect(screen.getByText('F:9g')).toBeInTheDocument();
    expect(screen.getByText('F:8g')).toBeInTheDocument();
  });
});
