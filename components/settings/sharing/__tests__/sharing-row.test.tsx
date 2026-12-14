import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SharingChoiceProvider } from '@/components/privacy/sharing-choice-provider';
import { SharingRow } from '../sharing-row';

const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  save: vi.fn(async (_enabled: boolean) => undefined),
}));

vi.mock('@/lib/actions/visibility/sharing-preferences', () => ({
  setAutoShareToCircle: mocks.save,
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: mocks.refresh }),
}));
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));

function tree(initialEnabled: boolean) {
  return (
    <SharingChoiceProvider
      userId="user-1"
      initialEnabled={initialEnabled}
      shouldAsk={false}
    >
      <SharingRow />
    </SharingChoiceProvider>
  );
}

describe('SharingRow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('adopts a new server value while it stays mounted', () => {
    const view = render(tree(false));
    expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'false');

    view.rerender(tree(true));

    expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
  });

  it('saves the change and refreshes the profile it was seeded from', async () => {
    render(tree(false));

    await userEvent.click(screen.getByRole('switch'));

    await waitFor(() => expect(mocks.refresh).toHaveBeenCalledTimes(1));
    expect(mocks.save).toHaveBeenCalledWith(true);
    expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
  });

  it('rolls back when the save fails', async () => {
    mocks.save.mockRejectedValueOnce(new Error('offline'));
    render(tree(true));

    await userEvent.click(screen.getByRole('switch'));

    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith(false));
    await waitFor(() => expect(screen.getByRole('switch')).not.toBeDisabled());
    expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
});
