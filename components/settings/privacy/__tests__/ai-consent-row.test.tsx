import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { setAiProcessingConsent } = vi.hoisted(() => ({
  setAiProcessingConsent: vi.fn(),
}));
vi.mock('@/lib/actions/privacy/ai-consent', () => ({ setAiProcessingConsent }));

import {
  AiConsentProvider,
  useAiConsent,
} from '@/components/privacy/ai-consent-provider';
import { AiConsentRow } from '@/components/settings/privacy/ai-consent-row';
import {
  AI_CONSENT_VERSION,
  type AiConsentStatus,
} from '@/lib/domain/privacy/consent-version';

function NextAiRequest() {
  return <p>{useAiConsent().gate.consented ? 'goes out' : 'asks first'}</p>;
}

function renderRow(initialStatus: AiConsentStatus) {
  render(
    <AiConsentProvider initialStatus={initialStatus}>
      <AiConsentRow />
      <NextAiRequest />
    </AiConsentProvider>
  );
  return screen.getByRole('switch');
}

beforeEach(() => {
  setAiProcessingConsent.mockReset();
});
afterEach(cleanup);

describe('AiConsentRow', () => {
  it('shows a consent to an older text as on, where it can be withdrawn', async () => {
    setAiProcessingConsent.mockResolvedValue({ aiProcessingConsentedAt: null });
    const toggle = renderRow('outdated');
    expect(toggle).toBeChecked();

    await userEvent.click(toggle);

    expect(setAiProcessingConsent).toHaveBeenCalledExactlyOnceWith(false);
    expect(toggle).not.toBeChecked();
  });

  it('goes back to on, and still asks for the new text, when a withdrawal fails', async () => {
    setAiProcessingConsent.mockRejectedValue(new Error('offline'));
    const toggle = renderRow('outdated');

    await userEvent.click(toggle);

    expect(toggle).toBeChecked();
    expect(screen.getByText('asks first')).toBeInTheDocument();
  });

  it('records the current text when switched on', async () => {
    setAiProcessingConsent.mockResolvedValue({
      aiProcessingConsentedAt: '2026-12-08T12:10:00.000Z',
    });
    const toggle = renderRow('none');

    await userEvent.click(toggle);

    expect(setAiProcessingConsent).toHaveBeenCalledExactlyOnceWith(
      true,
      AI_CONSENT_VERSION
    );
    expect(toggle).toBeChecked();
  });
});
