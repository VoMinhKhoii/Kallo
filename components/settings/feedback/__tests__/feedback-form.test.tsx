// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { FeedbackForm } from '../feedback-form';
import type { FeedbackProblem } from '../send-feedback';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

function renderForm(problem: FeedbackProblem | null) {
  render(
    <FeedbackForm
      type="bug"
      setType={vi.fn()}
      message="It broke"
      setMessage={vi.fn()}
      file={null}
      problem={problem}
      pending={false}
      fileInput={createRef<HTMLInputElement>()}
      canSubmit
      pickFile={vi.fn()}
      clearFile={vi.fn()}
      handleSubmit={vi.fn()}
    />
  );
}

describe('FeedbackForm', () => {
  it('fills only the selected feedback category', () => {
    renderForm(null);
    for (const category of ['bug', 'ingredient', 'idea']) {
      const button = screen.getByRole('button', { name: 'types.' + category });
      expect(button.querySelector('svg')).toHaveAttribute(
        'fill',
        category === 'bug' ? 'currentColor' : 'none'
      );
    }
  });

  it('puts a send failure under the message and above the actions', () => {
    renderForm('unconfirmedError');

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('unconfirmedError');
    expect(alert).toHaveClass('text-left', 'text-kallo-error');
    expect(alert).not.toHaveClass('text-kallo-danger');
    expect(
      screen.getByRole('textbox').compareDocumentPosition(alert) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      alert.compareDocumentPosition(
        screen.getByRole('button', { name: 'submit' })
      ) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it('offers to send without the screenshot only when it was too large', () => {
    renderForm('screenshotTooLarge');

    expect(screen.getByRole('alert')).toHaveTextContent('screenshotTooLarge');
    expect(
      screen.getByRole('button', { name: 'submitWithoutScreenshot' })
    ).toBeEnabled();
  });

  it('shows no error line when nothing failed', () => {
    renderForm(null);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
