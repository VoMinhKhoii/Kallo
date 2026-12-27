// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useContext } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { getOnboardingProfile, setAutoShareToCircle } = vi.hoisted(() => ({
  getOnboardingProfile: vi.fn(),
  setAutoShareToCircle: vi.fn(),
}));
vi.mock('@/lib/domain/onboarding/actions', () => ({ getOnboardingProfile }));
vi.mock('@/lib/actions/visibility/sharing-preferences', () => ({
  setAutoShareToCircle,
}));

import {
  SharingChoiceProvider,
  useStoredSharing,
} from '@/components/privacy/sharing-choice-provider';
import {
  SharingChoiceContext,
  type SharingChoiceGate,
} from '@/lib/domain/social/shares/sharing-choice';

interface Handles {
  gate: SharingChoiceGate | null;
  setting: ReturnType<typeof useStoredSharing> | null;
}

function Probe({ handles }: { handles: Handles }) {
  handles.gate = useContext(SharingChoiceContext);
  handles.setting = useStoredSharing();
  return <p>sharing:{String(handles.setting.enabled)}</p>;
}

function renderProvider(props: {
  userId?: string;
  initialEnabled?: boolean;
  shouldAsk: boolean | null;
}) {
  const handles: Handles = { gate: null, setting: null };
  const tree = (next: typeof props) => (
    <SharingChoiceProvider
      userId={next.userId ?? 'user-1'}
      initialEnabled={next.initialEnabled ?? false}
      shouldAsk={next.shouldAsk}
    >
      <Probe handles={handles} />
    </SharingChoiceProvider>
  );
  const view = render(tree(props));
  return {
    gate: () => {
      if (!handles.gate) throw new Error('provider did not render');
      return handles.gate;
    },
    setting: () => {
      if (!handles.setting) throw new Error('provider did not render');
      return handles.setting;
    },
    rerender: (next: typeof props) => view.rerender(tree(next)),
  };
}

function track(promise: Promise<void>) {
  const state = { settled: false };
  void promise.then(() => {
    state.settled = true;
  });
  return state;
}

beforeEach(() => {
  getOnboardingProfile.mockReset();
  setAutoShareToCircle.mockReset();
  setAutoShareToCircle.mockResolvedValue(undefined);
});
afterEach(cleanup);

describe('SharingChoiceProvider', () => {
  it('rechecks an unknown profile once and holds both saves for the choice', async () => {
    getOnboardingProfile.mockResolvedValueOnce({
      shouldAskAutoShare: true,
      autoShareToCircle: false,
    });
    const { gate } = renderProvider({ shouldAsk: null });
    const saves = [gate().ensure(), gate().ensure()];
    const held = track(Promise.all(saves).then(() => undefined));
    await screen.findByRole('alertdialog');
    expect(held.settled).toBe(false);
    expect(getOnboardingProfile).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: 'keepPrivate' }));
    await Promise.all(saves);
    expect(setAutoShareToCircle).toHaveBeenCalledExactlyOnceWith(
      false,
      'user-1'
    );
  });

  it('stops a save on a failed read and recovers an existing choice on retry', async () => {
    getOnboardingProfile
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({
        shouldAskAutoShare: false,
        autoShareToCircle: true,
      });
    const { gate } = renderProvider({ shouldAsk: null });
    await expect(gate().ensure()).rejects.toThrow('offline');
    await act(() => gate().ensure());
    expect(screen.getByText('sharing:true')).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(setAutoShareToCircle).not.toHaveBeenCalled();
  });

  it('lets a save straight through when the server does not ask', async () => {
    const { gate } = renderProvider({ shouldAsk: false });

    await expect(gate().ensure()).resolves.toBeUndefined();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(setAutoShareToCircle).not.toHaveBeenCalled();
  });

  it('holds the first save until auto-sharing is enabled, then never asks again', async () => {
    const { gate } = renderProvider({ shouldAsk: true });

    let save: Promise<void> = Promise.resolve();
    act(() => {
      save = gate().ensure();
    });
    const held = track(save);
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    expect(held.settled).toBe(false);

    await userEvent.click(screen.getByRole('button', { name: 'enable' }));

    await save;
    expect(setAutoShareToCircle).toHaveBeenCalledExactlyOnceWith(
      true,
      'user-1'
    );
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(screen.getByText('sharing:true')).toBeInTheDocument();

    await gate().ensure();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(setAutoShareToCircle).toHaveBeenCalledTimes(1);
  });

  it('records Keep meals private and continues the save', async () => {
    const { gate } = renderProvider({ shouldAsk: true });

    let save: Promise<void> = Promise.resolve();
    act(() => {
      save = gate().ensure();
    });
    await userEvent.click(
      await screen.findByRole('button', { name: 'keepPrivate' })
    );

    await save;
    expect(setAutoShareToCircle).toHaveBeenCalledExactlyOnceWith(
      false,
      'user-1'
    );
    expect(screen.getByText('sharing:false')).toBeInTheDocument();
  });

  it.each([
    ['enable', 'keepPrivate'],
    ['keepPrivate', 'enable'],
  ])('spins only %s while it saves and locks both', async (chosen, other) => {
    let finish!: () => void;
    setAutoShareToCircle.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        finish = resolve;
      })
    );
    const { gate } = renderProvider({ shouldAsk: true });
    let save: Promise<void> = Promise.resolve();
    act(() => {
      save = gate().ensure();
    });
    await userEvent.click(await screen.findByRole('button', { name: chosen }));

    const pressed = screen.getByRole('button', { name: chosen });
    const idle = screen.getByRole('button', { name: other });
    expect(pressed).toBeDisabled();
    expect(idle).toBeDisabled();
    expect(pressed).toHaveAttribute('aria-busy', 'true');
    expect(idle).toHaveAttribute('aria-busy', 'false');
    expect(pressed.querySelector('.animate-spin')).not.toBeNull();
    expect(idle.querySelector('.animate-spin')).toBeNull();

    await act(async () => finish());
    await save;
    expect(setAutoShareToCircle).toHaveBeenCalledTimes(1);
  });

  it('treats Escape as keeping meals private, never as sharing', async () => {
    const { gate } = renderProvider({ shouldAsk: true });

    let save: Promise<void> = Promise.resolve();
    act(() => {
      save = gate().ensure();
    });
    await screen.findByRole('alertdialog');
    await userEvent.keyboard('{Escape}');

    await save;
    expect(setAutoShareToCircle).toHaveBeenCalledExactlyOnceWith(
      false,
      'user-1'
    );
  });

  it('asks once for saves that arrive together', async () => {
    const { gate } = renderProvider({ shouldAsk: true });

    let first: Promise<void> = Promise.resolve();
    let second: Promise<void> = Promise.resolve();
    act(() => {
      first = gate().ensure();
      second = gate().ensure();
    });
    expect(await screen.findAllByRole('alertdialog')).toHaveLength(1);

    await userEvent.click(screen.getByRole('button', { name: 'keepPrivate' }));

    await Promise.all([first, second]);
    expect(setAutoShareToCircle).toHaveBeenCalledTimes(1);
  });

  it('keeps the save held with a retry when the choice fails to save', async () => {
    setAutoShareToCircle.mockRejectedValueOnce(new Error('offline'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { gate } = renderProvider({ shouldAsk: true });

    let save: Promise<void> = Promise.resolve();
    act(() => {
      save = gate().ensure();
    });
    const held = track(save);
    await userEvent.click(
      await screen.findByRole('button', { name: 'enable' })
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('error');
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(held.settled).toBe(false);
    expect(screen.getByText('sharing:false')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'enable' }));

    await save;
    expect(setAutoShareToCircle).toHaveBeenCalledTimes(2);
    expect(screen.getByText('sharing:true')).toBeInTheDocument();
  });

  it('lets the user leave after a failed write and asks again on retry', async () => {
    setAutoShareToCircle.mockRejectedValueOnce(new Error('offline'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { gate } = renderProvider({ shouldAsk: true });
    let save!: Promise<void>;
    act(() => {
      save = gate().ensure();
    });
    const aborted = expect(save).rejects.toThrow('error');
    await userEvent.click(
      await screen.findByRole('button', { name: 'enable' })
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'cancel' })
    );
    await aborted;
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(setAutoShareToCircle).toHaveBeenCalledTimes(1);
    act(() => {
      void gate().ensure();
    });
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('does not ask after the choice was made in Settings', async () => {
    const { gate, setting } = renderProvider({ shouldAsk: true });

    act(() =>
      setting().adopt({ userId: 'user-1', enabled: true, chosen: true })
    );
    expect(screen.getByText('sharing:true')).toBeInTheDocument();

    await gate().ensure();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('keeps asking when a Settings change did not land', async () => {
    const { gate, setting } = renderProvider({ shouldAsk: true });

    act(() =>
      setting().adopt({ userId: 'user-1', enabled: false, chosen: false })
    );
    act(() => {
      void gate().ensure();
    });
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
  });

  it('ignores a late Settings answer from the previous account', () => {
    const view = renderProvider({ userId: 'user-1', shouldAsk: true });
    view.rerender({ userId: 'user-2', shouldAsk: true });

    act(() =>
      view.setting().adopt({ userId: 'user-1', enabled: true, chosen: true })
    );

    expect(screen.getByText('sharing:false')).toBeInTheDocument();
  });

  it('finishes on a lost reply once the server shows the choice landed', async () => {
    setAutoShareToCircle.mockRejectedValueOnce(new Error('lost reply'));
    getOnboardingProfile.mockResolvedValueOnce({
      userId: 'user-1',
      shouldAskAutoShare: false,
      autoShareToCircle: true,
    });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { gate } = renderProvider({ shouldAsk: true });
    let save: Promise<void> = Promise.resolve();
    act(() => {
      save = gate().ensure();
    });

    await userEvent.click(
      await screen.findByRole('button', { name: 'enable' })
    );

    await save;
    expect(screen.getByText('sharing:true')).toBeInTheDocument();
    expect(setAutoShareToCircle).toHaveBeenCalledTimes(1);
  });

  it('adopts newer server values for the same account', () => {
    const view = renderProvider({ shouldAsk: true, initialEnabled: false });

    view.rerender({ shouldAsk: false, initialEnabled: true });

    expect(screen.getByText('sharing:true')).toBeInTheDocument();
  });

  it('asks the next account even when the last one already chose', async () => {
    const view = renderProvider({ userId: 'user-1', shouldAsk: true });
    let save: Promise<void> = Promise.resolve();
    act(() => {
      save = view.gate().ensure();
    });
    await userEvent.click(
      await screen.findByRole('button', { name: 'keepPrivate' })
    );
    await save;

    view.rerender({ userId: 'user-2', shouldAsk: true });

    act(() => {
      void view.gate().ensure();
    });
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
  });

  it('drops a held save when the account changes under it', async () => {
    const view = renderProvider({ userId: 'user-1', shouldAsk: true });
    let save: Promise<void> = Promise.resolve();
    act(() => {
      save = view.gate().ensure();
    });
    const held = track(save);
    await screen.findByRole('alertdialog');

    view.rerender({ userId: 'user-2', shouldAsk: false });

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(held.settled).toBe(false);
    expect(setAutoShareToCircle).not.toHaveBeenCalled();
  });
});
