// @vitest-environment jsdom
import { ArrowUpFilled } from '@kallo/icons';
import { fireEvent, render } from '@testing-library/react';
import { Activity } from 'react';
import { expect, it, vi } from 'vitest';
import { InlineMealTrigger } from '../meal-trigger';

it('keeps edits to a restored draft when the dashboard is shown again', () => {
  const draft = { text: 'Phở bò' };
  const submit = vi.fn();
  const page = (mode: 'visible' | 'hidden') => (
    <Activity mode={mode}>
      <InlineMealTrigger
        onSubmitMeal={submit}
        restoredDraft={draft}
        streaming={{
          isActive: false,
          ticker: null,
          loaderIndex: 0,
          error: null,
          consentNotice: null,
          onRetry: vi.fn(),
          onDismiss: vi.fn(),
        }}
      />
    </Activity>
  );
  const view = render(page('visible'));
  const input = view.getByRole('textbox');
  expect(input).toHaveValue(draft.text);
  fireEvent.change(input, { target: { value: 'Phở bò tái' } });
  view.rerender(page('hidden'));
  view.rerender(page('visible'));
  fireEvent.click(view.getByRole('button', { name: 'send' }));
  expect(submit).toHaveBeenCalledWith('Phở bò tái');
});

it('sends with the solid arrow before and after an analysis', () => {
  const page = (isActive: boolean) => (
    <InlineMealTrigger
      onSubmitMeal={vi.fn()}
      streaming={{
        isActive,
        ticker: null,
        loaderIndex: 0,
        error: null,
        consentNotice: null,
        onRetry: vi.fn(),
        onDismiss: vi.fn(),
      }}
    />
  );
  const solid = render(<ArrowUpFilled />).container.querySelector('path')!;
  const view = render(page(false));
  const expectSolidSend = () => {
    const send = view.getByRole('button', { name: 'send' });
    expect(send).toHaveClass('h-8', 'w-8');
    expect(send.querySelector('svg')).toHaveClass('size-icon-inline');
    expect(send.querySelector('path')?.outerHTML).toBe(solid.outerHTML);
  };
  expectSolidSend();
  view.rerender(page(true));
  expect(view.queryByRole('button', { name: 'send' })).toBeNull();
  view.rerender(page(false));
  expectSolidSend();
});
