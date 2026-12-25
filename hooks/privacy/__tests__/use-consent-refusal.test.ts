// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useConsentRefusal } from '@/hooks/privacy/use-consent-refusal';
import type { AiConsentGate } from '@/lib/domain/privacy/consent-gate';

function gate(reviewAnswer: boolean): AiConsentGate {
  return {
    consented: false,
    ensure: vi.fn(async () => true),
    onRequired: vi.fn(async () => true),
    onRefused: vi.fn(),
    review: vi.fn(async () => reviewAnswer),
  };
}

function setup(reviewAnswer: boolean) {
  const aiConsent = gate(reviewAnswer);
  const hook = renderHook(({ scope }) => useConsentRefusal(aiConsent, scope), {
    initialProps: { scope: 'user-1:2026-12-17' },
  });
  return { aiConsent, ...hook };
}

describe('useConsentRefusal', () => {
  it('shows the note only on the day the refusal happened', () => {
    const { result, rerender } = setup(true);
    act(() => result.current.onRefused('Pho'));
    expect(result.current.notice?.draft).toBe('Pho');
    expect(result.current.notice).not.toBeNull();

    rerender({ scope: 'user-1:2026-12-16' });
    expect(result.current.notice).toBeNull();

    rerender({ scope: 'user-1:2026-12-17' });
    expect(result.current.notice).not.toBeNull();
  });

  it('clears the note after Continue in the review, without sending anything', async () => {
    const { result, aiConsent } = setup(true);
    act(() => result.current.onRefused('Pho'));

    await act(async () => result.current.notice?.onReview());

    expect(aiConsent.review).toHaveBeenCalledOnce();
    expect(aiConsent.ensure).not.toHaveBeenCalled();
    expect(result.current.notice).toBeNull();
  });

  it('keeps the way back when the review is dismissed', async () => {
    const { result } = setup(false);
    act(() => result.current.onRefused('Pho'));

    await act(async () => result.current.notice?.onReview());

    expect(result.current.notice).not.toBeNull();
  });

  it('clears the note once a new analysis starts', () => {
    const { result } = setup(true);
    act(() => result.current.onRefused('Pho'));
    act(() => result.current.onStart());
    expect(result.current.notice).toBeNull();
  });
});
