// @vitest-environment jsdom
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SharingChoiceProvider } from '@/components/privacy/sharing-choice-provider';
import { SharingRow } from '../sharing-row';

const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  write: vi.fn(),
  read: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('@/lib/actions/visibility/sharing-preferences', () => ({
  setAutoShareToCircle: mocks.write,
  readAutoShareToCircle: mocks.read,
}));
vi.mock('@/lib/domain/onboarding/actions', () => ({
  getOnboardingProfile: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: mocks.refresh }),
}));
vi.mock('sonner', () => ({ toast: { error: mocks.toastError } }));

const stored = (autoShareToCircle: boolean, userId = 'u1') => ({
  userId,
  autoShareToCircle,
});

function row(enabled: boolean, userId = 'u1') {
  return (
    <SharingChoiceProvider
      userId={userId}
      initialEnabled={enabled}
      shouldAsk={false}
    >
      <SharingRow key={userId} />
    </SharingChoiceProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  mocks.write.mockResolvedValue(undefined);
});

describe('SharingRow', () => {
  it('adopts a new server value while it stays mounted', () => {
    const view = render(row(false));
    expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'false');

    view.rerender(row(true));

    expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
  });

  it('refreshes the profile it was seeded from after a save', async () => {
    render(row(false));

    await userEvent.click(screen.getByRole('switch'));

    await waitFor(() => expect(mocks.refresh).toHaveBeenCalledTimes(1));
    expect(mocks.read).not.toHaveBeenCalled();
  });

  it('holds the saved state behind a spinner while turning off', async () => {
    const write = Promise.withResolvers<void>();
    mocks.write.mockReturnValueOnce(write.promise);
    render(row(true));

    await userEvent.click(screen.getByRole('switch'));

    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('turningOff');
    await act(async () => write.resolve());
    expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'false');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(mocks.write).toHaveBeenCalledExactlyOnceWith(false, 'u1');
  });

  it('shows the switch still on with a lasting reason when a fresh read finds it on', async () => {
    mocks.write.mockRejectedValueOnce(new Error('lost reply'));
    mocks.read.mockResolvedValueOnce(stored(true));
    render(row(true));

    await userEvent.click(screen.getByRole('switch'));

    expect(await screen.findByRole('alert')).toHaveTextContent('offFailed');
    expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
    expect(mocks.write).toHaveBeenCalledTimes(1);
    expect(mocks.toastError).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('switch'));
    await waitFor(() =>
      expect(screen.getByRole('switch')).toHaveAttribute(
        'aria-checked',
        'false'
      )
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(mocks.write).toHaveBeenCalledTimes(2);
  });

  it('shows off normally when the fresh read confirms the write landed', async () => {
    mocks.write.mockRejectedValueOnce(new Error('lost reply'));
    mocks.read.mockResolvedValueOnce(stored(false));
    render(row(true));

    await userEvent.click(screen.getByRole('switch'));

    await waitFor(() =>
      expect(screen.getByRole('switch')).toHaveAttribute(
        'aria-checked',
        'false'
      )
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it('offers a read-only check when neither the write nor the read answers', async () => {
    const user = userEvent.setup();
    mocks.write.mockRejectedValueOnce(new Error('offline'));
    mocks.read.mockRejectedValueOnce(new Error('offline'));
    render(row(true));

    await user.click(screen.getByRole('switch'));

    expect(await screen.findByRole('alert')).toHaveTextContent('unknown');
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    expect(mocks.refresh).not.toHaveBeenCalled();

    const read = Promise.withResolvers<ReturnType<typeof stored>>();
    mocks.read.mockReturnValueOnce(read.promise);
    const check = screen.getByRole('button', { name: 'checkAgain' });
    await user.click(check);
    expect(check).toBeDisabled();
    expect(check).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('unknown');

    await act(async () => read.resolve(stored(true)));

    expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('offFailed');
    expect(mocks.write).toHaveBeenCalledTimes(1);
    expect(mocks.read).toHaveBeenCalledTimes(2);
  });

  it('treats a read from another account as unknown', async () => {
    mocks.write.mockRejectedValueOnce(new Error('lost reply'));
    mocks.read.mockResolvedValueOnce(stored(false, 'u2'));
    render(row(true));

    await userEvent.click(screen.getByRole('switch'));

    expect(await screen.findByRole('alert')).toHaveTextContent('unknown');
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });

  it('is just as truthful when turning on fails', async () => {
    mocks.write.mockRejectedValueOnce(new Error('lost reply'));
    mocks.read.mockResolvedValueOnce(stored(false));
    render(row(false));

    await userEvent.click(screen.getByRole('switch'));

    expect(await screen.findByRole('alert')).toHaveTextContent('onFailed');
    expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'false');
  });

  it('sends one write for a double tap', async () => {
    const write = Promise.withResolvers<void>();
    mocks.write.mockReturnValueOnce(write.promise);
    render(row(true));
    const toggle = screen.getByRole('switch');

    await act(async () => {
      toggle.click();
      toggle.click();
    });
    await act(async () => write.resolve());

    expect(mocks.write).toHaveBeenCalledTimes(1);
  });
});
