// @vitest-environment jsdom

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FormProvider, useForm } from 'react-hook-form';
import { describe, expect, it } from 'vitest';
import { RegionalRows } from '../regional-rows';

function Rows({ country }: { country: string }) {
  const form = useForm({
    defaultValues: {
      countryOfOrigin: null,
      countryOfResidence: country,
      weekStartsOn: null,
    },
  });
  return (
    <FormProvider {...form}>
      <RegionalRows />
      <output>{JSON.stringify(form.watch('weekStartsOn'))}</output>
      <button
        type="button"
        onClick={() => form.setValue('countryOfResidence', 'Vietnam' as never)}
      >
        move
      </button>
    </FormProvider>
  );
}

const field = (name: string) => screen.getAllByRole('button', { name })[0];

describe('RegionalRows week start', () => {
  it('follows the country until the person picks another day', async () => {
    const user = userEvent.setup();
    render(<Rows country="United States" />);
    expect(field('day0')).toBeInTheDocument();

    await user.click(screen.getByText('move'));
    expect(field('day1')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('null');

    await user.click(field('day1'));
    await user.click(
      screen.getAllByRole('button', { name: 'day0' }).at(-1) as HTMLElement
    );
    expect(screen.getByRole('status')).toHaveTextContent('0');

    await user.click(field('day0'));
    await user.click(
      screen.getAllByRole('button', { name: 'day1' }).at(-1) as HTMLElement
    );
    expect(screen.getByRole('status')).toHaveTextContent('null');
  });
});
