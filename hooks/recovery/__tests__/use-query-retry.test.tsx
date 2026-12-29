// @vitest-environment jsdom
import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
  useQuery,
} from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useQueryRetry } from '@/hooks/recovery/use-query-retry';

const read = vi.fn();
let client: QueryClient;

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

function mount() {
  return renderHook(
    () => {
      const query = useQuery({ queryKey: ['list'], queryFn: read });
      return { data: query.data, ...useQueryRetry(query) };
    },
    { wrapper }
  ).result;
}

beforeEach(() => {
  read.mockReset();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => {
  onlineManager.setOnline(true);
  client.clear();
});

it('reads a first load as neither failed nor retrying', () => {
  read.mockReturnValue(new Promise(() => {}));
  expect(mount().current).toMatchObject({ failed: false, retrying: false });
});

it('keeps a first-load failure on screen and busy through one retry', async () => {
  read.mockRejectedValueOnce(new Error('offline'));
  const result = mount();
  await waitFor(() => expect(result.current.failed).toBe(true));
  expect(result.current.retrying).toBe(false);

  const answer = Promise.withResolvers<string>();
  read.mockReturnValueOnce(answer.promise);
  act(() => {
    result.current.retry();
    result.current.retry();
  });
  await waitFor(() => expect(result.current.retrying).toBe(true));
  expect(result.current.failed).toBe(true);
  act(() => result.current.retry());
  expect(read).toHaveBeenCalledTimes(2);

  await act(async () => answer.resolve('ready'));
  await waitFor(() => expect(result.current.data).toBe('ready'));
  expect(result.current).toMatchObject({ failed: false, retrying: false });
});

it('keeps the loaded answer when a later refresh fails', async () => {
  read.mockResolvedValueOnce('ready');
  const result = mount();
  await waitFor(() => expect(result.current.data).toBe('ready'));

  read.mockRejectedValueOnce(new Error('offline'));
  await act(() => client.invalidateQueries({ queryKey: ['list'] }));
  await waitFor(() => expect(result.current.failed).toBe(true));
  expect(result.current.data).toBe('ready');
});

it('does not fall back to a first load while a retry waits for a connection', async () => {
  read.mockRejectedValueOnce(new Error('offline'));
  const result = mount();
  await waitFor(() => expect(result.current.failed).toBe(true));

  act(() => onlineManager.setOnline(false));
  act(() => result.current.retry());

  await waitFor(() => expect(result.current.retrying).toBe(true));
  expect(result.current.failed).toBe(true);
  expect(read).toHaveBeenCalledTimes(1);
});
