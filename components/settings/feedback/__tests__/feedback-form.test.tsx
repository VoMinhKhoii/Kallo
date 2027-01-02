// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { createRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { FeedbackForm } from '../feedback-form';
import type { FeedbackProblem } from '../send-feedback';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

function Form({ problem }: { problem: FeedbackProblem | null }) {
  const [type, setType] = useState<'bug' | 'ingredient' | 'idea'>('bug');
  return (
    <FeedbackForm
      type={type}
      setType={setType}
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

function renderForm(problem: FeedbackProblem | null) {
  render(<Form problem={problem} />);
}

describe('FeedbackForm', () => {
  it('moves the fill to the picked feedback category and back', () => {
    renderForm(null);
    const categories = ['bug', 'ingredient', 'idea'];
    const button = (category: string) =>
      screen.getByRole('button', { name: 'types.' + category });
    for (const selected of [...categories, 'bug']) {
      fireEvent.click(button(selected));
      for (const category of categories) {
        expect(button(category).querySelector('svg')).toHaveAttribute(
          'fill',
          category === selected ? 'currentColor' : 'none'
        );
      }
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
