// @vitest-environment jsdom
import { ArrowDownFilled, ArrowUpFilled, EqualFilled } from '@kallo/icons';
import { fireEvent, render, screen } from '@testing-library/react';
import { FormProvider, useForm } from 'react-hook-form';
import { expect, it } from 'vitest';
import { PlanControls } from '../plan-controls';

function Plan() {
  const form = useForm({
    defaultValues: { goal: 'cutting', aggression: 0.5, carbSplit: null },
  });
  return (
    <FormProvider {...form}>
      <PlanControls />
    </FormProvider>
  );
}

it('fills only the chosen goal, including when it is chosen again', () => {
  render(<Plan />);
  const goals = [
    ['cutting', ArrowDownFilled],
    ['maintaining', EqualFilled],
    ['bulking', ArrowUpFilled],
  ] as const;
  const button = (goal: string) => screen.getByRole('button', { name: goal });
  for (const [chosen, Filled] of [...goals, goals[0]]) {
    fireEvent.click(button(chosen));
    for (const [goal] of goals) {
      expect(button(goal)).toHaveAttribute(
        'aria-pressed',
        String(goal === chosen)
      );
      expect(button(goal).querySelector('svg')).toHaveAttribute(
        'fill',
        goal === chosen ? 'currentColor' : 'none'
      );
    }
    const solid = render(<Filled />);
    expect(button(chosen).querySelector('path')?.outerHTML).toBe(
      solid.container.querySelector('path')?.outerHTML
    );
    solid.unmount();
  }
});
