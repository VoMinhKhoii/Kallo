// @vitest-environment jsdom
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
