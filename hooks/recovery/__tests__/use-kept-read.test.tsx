// @vitest-environment jsdom
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import { useKeptRead } from '@/hooks/recovery/use-kept-read';

it('does not carry a pressed retry over to the next day', async () => {
  const read = vi.fn((day: string) => {
    if (day === 'monday' && read.mock.calls.length === 1) {
      return Promise.reject(new Error('down'));
    }
    return new Promise<string>(() => {});
  });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result, rerender } = renderHook(
    ({ day }) =>
      useKeptRead(
        useQuery({ queryKey: ['day', day], queryFn: () => read(day) }),
        day
      ),
    { wrapper, initialProps: { day: 'monday' } }
  );
  await waitFor(() => expect(result.current.failed).toBe(true));

  act(() => result.current.retry());
  expect(result.current).toMatchObject({ failed: true, retrying: true });

  rerender({ day: 'tuesday' });
  expect(result.current).toMatchObject({ failed: false, retrying: false });
});
