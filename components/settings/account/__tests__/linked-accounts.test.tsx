// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { LinkedAccounts } from '../linked-accounts';

const { auth, report } = vi.hoisted(() => ({
  auth: {
    getUserIdentities: vi.fn(),
    linkIdentity: vi.fn(),
    unlinkIdentity: vi.fn(),
  },
  report: vi.fn(),
}));

vi.mock('@/lib/infra/supabase/client', () => ({
  createClient: () => ({ auth }),
}));
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'en',
}));
vi.mock('sonner', () => ({ toast: { error: report } }));

it('shows progress only on the chosen provider and releases both on rejection', async () => {
  const user = userEvent.setup();
  const client = new QueryClient();
  auth.getUserIdentities.mockResolvedValue({
    data: { identities: [{ provider: 'email' }, { provider: 'apple' }] },
  });
  const operation = Promise.withResolvers<void>();
  auth.unlinkIdentity.mockReturnValue(operation.promise);
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    render(
      <QueryClientProvider client={client}>
        <LinkedAccounts />
      </QueryClientProvider>
    );
    const apple = await screen.findByRole('button', { name: /Apple/ });
    const google = screen.getByRole('button', { name: /Google/ });
    await user.click(apple);
    expect(apple).toBeDisabled();
    expect(apple).toHaveAttribute('aria-busy', 'true');
    expect(google).toBeDisabled();
    expect(google).toHaveAttribute('aria-busy', 'false');
    await user.click(google);
    expect(auth.linkIdentity).not.toHaveBeenCalled();
    operation.reject(new Error('offline'));
    await waitFor(() => expect(apple).toBeEnabled());
    expect(report).toHaveBeenCalledExactlyOnceWith('linkedDisconnectError');
    expect(google).toBeEnabled();
    auth.linkIdentity.mockResolvedValue({ error: null });
    await user.click(google);
    expect(google).toHaveAttribute('aria-busy', 'true');
    expect(apple).toHaveAttribute('aria-busy', 'false');
    expect(apple).toBeDisabled();
  } finally {
    log.mockRestore();
    client.clear();
  }
});

it('retries sign-in methods in place without offering to connect', async () => {
  const user = userEvent.setup();
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const answer = Promise.withResolvers<unknown>();
  auth.getUserIdentities
    .mockReset()
    .mockResolvedValueOnce({ data: null, error: new Error('offline') })
    .mockReturnValueOnce(answer.promise);
  render(
    <QueryClientProvider client={client}>
      <LinkedAccounts />
    </QueryClientProvider>
  );
  expect(await screen.findByText('linkedLoadError')).toHaveClass(
    'text-kallo-error'
  );
  expect(screen.queryByRole('button', { name: /Google/ })).toBeNull();
  await user.click(screen.getByRole('button', { name: 'retry' }));

  const retry = screen.getByRole('button', { name: 'retry' });
  await waitFor(() => expect(retry).toHaveAttribute('aria-busy', 'true'));
  await user.click(retry);
  expect(auth.getUserIdentities).toHaveBeenCalledTimes(2);
  expect(screen.queryByText('linkedLoading')).toBeNull();

  answer.resolve({ data: { identities: [{ provider: 'email' }] } });
  expect(
    await screen.findByRole('button', { name: /Google/ })
  ).toBeInTheDocument();
  expect(screen.queryByText('linkedLoadError')).toBeNull();
  client.clear();
});
