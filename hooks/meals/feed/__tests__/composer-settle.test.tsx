// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useSettledOnce } from '@/hooks/meals/feed/use-settled-once';

describe('the composer layout spring', () => {
  it('stays off through the render that resolves the day', () => {
    const { result, rerender } = renderHook(
      ({ loading }: { loading: boolean }) => useSettledOnce(loading),
      { initialProps: { loading: true } }
    );
    expect(result.current).toBe(false);

    rerender({ loading: false });
    expect(result.current).toBe(false);
  });

  it('turns on for every render after that', () => {
    const { result, rerender } = renderHook(
      ({ loading }: { loading: boolean }) => useSettledOnce(loading),
      { initialProps: { loading: true } }
    );
    rerender({ loading: false });
    rerender({ loading: false });

    expect(result.current).toBe(true);
  });

  it('stays on once settled, even if the day goes loading again', () => {
    const { result, rerender } = renderHook(
      ({ loading }: { loading: boolean }) => useSettledOnce(loading),
      { initialProps: { loading: false } }
    );
    rerender({ loading: true });
    expect(result.current).toBe(true);
  });
});
