// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { MealEntry } from '@/lib/core/types/dashboard';
import { MealList } from '../meal-list';

const MEAL: MealEntry = {
  id: 'meal-1',
  label: 'Phở bò',
  calories: 553,
  loggedAt: '2026-04-29T01:00:00.000Z',
  proteinG: 38,
  carbsG: 62,
  fatG: 18,
};

describe('MealList', () => {
  it('says what the meal was, when, and what it came to', () => {
    render(<MealList meals={[MEAL]} />);

    expect(screen.getByText('Phở bò')).toBeInTheDocument();
    expect(screen.getByText('553')).toBeInTheDocument();
    // The clock time is the viewer's, so assert the element rather than a zone.
    expect(screen.getByRole('time')).toHaveAttribute('dateTime', MEAL.loggedAt);
  });

  it('draws the composition under the figure', () => {
    render(<MealList meals={[MEAL]} />);

    expect(screen.getByText(/P:\s*38g/)).toBeInTheDocument();
    expect(screen.getByText(/C:\s*62g/)).toBeInTheDocument();
    expect(screen.getByText(/F:\s*18g/)).toBeInTheDocument();
  });

  it('shows the whole grams counted by Today and preserves missing macros', () => {
    render(
      <MealList
        meals={[
          { ...MEAL, proteinG: 20.4, carbsG: 12.5, fatG: null },
          { ...MEAL, id: 'meal-2', proteinG: 15.3, carbsG: null, fatG: 4.6 },
        ]}
      />
    );

    expect(screen.getByText(/P:\s*20g/)).toBeInTheDocument();
    expect(screen.getByText(/P:\s*15g/)).toBeInTheDocument();
    expect(screen.getByText(/C:\s*13g/)).toBeInTheDocument();
    expect(screen.getByText(/F:\s*5g/)).toBeInTheDocument();
    expect(screen.getByText(/F:\s*—/)).toBeInTheDocument();
  });

  it('keeps a measured composition even when its label rounds to zero', () => {
    render(
      <MealList
        meals={[{ ...MEAL, proteinG: 0.4, carbsG: null, fatG: null }]}
      />
    );

    expect(screen.getByText(/P:\s*0g/)).toBeInTheDocument();
  });

  it('drops the composition for a meal whose macros were never resolved', () => {
    render(
      <MealList
        meals={[{ ...MEAL, proteinG: null, carbsG: null, fatG: null }]}
      />
    );

    // The name and the figure still stand; only the split it cannot draw goes.
    expect(screen.getByText('Phở bò')).toBeInTheDocument();
    expect(screen.queryByText(/P:/)).not.toBeInTheDocument();
  });

  it('offers the empty day a prompt, not an empty list', () => {
    render(<MealList meals={[]} />);

    expect(screen.getByText('noMealsToday')).toBeInTheDocument();
    expect(screen.getByText('mealReceiptsHint')).toBeInTheDocument();
  });

  it('lets a long Vietnamese label run to two lines at every width', () => {
    const label = 'cơm tấm + 1 đùi góc tư nướng bỏ da + mắm + đồ chua';
    render(
      <MealList
        meals={Array.from({ length: 8 }, (_, index) => ({
          ...MEAL,
          id: `meal-${index}`,
          label: index === 0 ? label : `${MEAL.label} ${index}`,
        }))}
      />
    );

    // The row used to squeeze to one line at xl, which clipped the tail off a
    // dish name. With the gauge column bounded there is room for the Circle
    // feed's own rhythm, at one density.
    // The row capitalises what it prints. A literal, not the helper applied to
    // the fixture: computing the expectation with the function under test
    // would let a regression in it pass here unseen.
    const name = screen.getByText(
      'Cơm tấm + 1 đùi góc tư nướng bỏ da + mắm + đồ chua'
    );
    expect(name).toHaveClass('line-clamp-2');
    expect(name.className).not.toContain('xl:');
    expect(screen.getByTestId('meal-list-scroll')).toHaveClass(
      'flex-1',
      'overflow-y-auto'
    );
  });
});
