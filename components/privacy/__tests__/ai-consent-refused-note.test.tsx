// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AiConsentRefusedNote } from '@/components/privacy/ai-consent-refused-note';

afterEach(cleanup);

describe('AiConsentRefusedNote', () => {
  it('explains the refusal and offers the review as a plain button', async () => {
    const onReview = vi.fn();
    render(<AiConsentRefusedNote onReview={onReview} />);

    expect(screen.getByRole('alert')).toHaveTextContent('refusedNote');
    await userEvent.click(screen.getByRole('button', { name: 'review' }));

    expect(onReview).toHaveBeenCalledOnce();
  });
});
