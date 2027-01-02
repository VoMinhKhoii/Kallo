// @vitest-environment jsdom
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FeatureKey } from '@/lib/domain/billing/entitlement/features';

const mocks = vi.hoisted(() => ({
  locked: vi.fn<(feature: FeatureKey) => boolean>(),
  requirePremium: vi.fn<(feature: FeatureKey) => boolean>(),
}));

vi.mock('@/components/billing/premium-guard-provider', () => ({
  usePremiumGuard: () => ({
    locked: mocks.locked,
    requirePremium: mocks.requirePremium,
    openPaywall: vi.fn(),
  }),
}));

import { ModePicker } from '../mode-picker/mode-picker';

const trigger = () =>
  screen.getByRole('button', { name: 'modePicker.ariaLabel' });
const row = (name: string) =>
  within(screen.getByRole('menu'))
    .getByText(name)
    .closest('button') as HTMLButtonElement;

async function renderPicker(
  options: Partial<React.ComponentProps<typeof ModePicker>> = {}
) {
  const props = {
    mode: 'manual' as const,
    intensity: 'medium' as const,
    expanded: true,
    onChangeMode: vi.fn(),
    onChangeIntensity: vi.fn(),
    ...options,
  };
  const view = render(<ModePicker {...props} />);
  await userEvent.setup().click(trigger());
  return { ...props, ...view };
}

describe('Logging mode menu', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.locked.mockReturnValue(false);
    mocks.requirePremium.mockImplementation((f) => !mocks.locked(f));
  });

  it('marks nothing as Premium for a user who has every feature and omits unavailable scanning', async () => {
    await renderPicker();
    expect(screen.getByRole('menu')).toHaveAccessibleName(
      'modePicker.ariaLabel'
    );
    expect(screen.queryByText('premium.chip')).toBeNull();
    expect(screen.queryByText('mode.barcode')).toBeNull();
    expect(row('mode.manual')).toHaveAttribute('aria-checked', 'true');
  });

  it('chips Instant and Cheat meal, never Manual or Scan, when both are locked', async () => {
    mocks.locked.mockImplementation(
      (f) => f === 'ai_analysis' || f === 'cheat_meal'
    );
    await renderPicker({ onScan: vi.fn() });
    expect(within(row('mode.normal')).getByText('premium.chip')).toBeTruthy();
    expect(within(row('mode.cheat')).getByText('premium.chip')).toBeTruthy();
    expect(within(row('mode.manual')).queryByText('premium.chip')).toBeNull();
    expect(within(row('mode.barcode')).queryByText('premium.chip')).toBeNull();
  });

  it.each([
    ['normal', 'ai_analysis'],
    ['cheat', 'cheat_meal'],
  ])(
    'checks the Premium guard for a locked %s choice before changing anything',
    async (mode, feature) => {
      const user = userEvent.setup();
      mocks.locked.mockReturnValue(true);
      const { onChangeMode, onChangeIntensity } = await renderPicker();
      await user.click(row(`mode.${mode}`));
      expect(mocks.requirePremium).toHaveBeenCalledWith(feature);
      expect(onChangeMode).not.toHaveBeenCalled();
      expect(onChangeIntensity).not.toHaveBeenCalled();
      expect(screen.queryByText('cheatIntensity.label')).toBeNull();
    }
  );

  it('switches to an unlocked mode and closes the menu each time', async () => {
    const user = userEvent.setup();
    const { onChangeMode } = await renderPicker();
    await user.click(row('mode.normal'));
    expect(screen.queryByRole('menu')).toBeNull();
    await user.click(trigger());
    await user.click(row('mode.manual'));
    expect(onChangeMode).toHaveBeenCalledTimes(2);
    expect(onChangeMode).toHaveBeenNthCalledWith(1, 'normal');
    expect(onChangeMode).toHaveBeenNthCalledWith(2, 'manual');
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('asks for intensity in place before enabling Cheat meal, including after going back', async () => {
    const user = userEvent.setup();
    const { onChangeMode, onChangeIntensity } = await renderPicker();
    const menu = screen.getByRole('menu');
    await user.click(row('mode.cheat'));
    expect(screen.getByRole('menu')).toBe(menu);
    expect(screen.queryByText('mode.cheat')).toBeNull();
    expect(row('cheatIntensity.medium')).toHaveAttribute(
      'aria-checked',
      'false'
    );
    await user.click(row('cheatIntensity.label'));
    expect(onChangeMode).not.toHaveBeenCalled();
    expect(onChangeIntensity).not.toHaveBeenCalled();
    await user.click(row('mode.cheat'));
    await user.click(row('cheatIntensity.heavy'));
    expect(onChangeIntensity).toHaveBeenCalledExactlyOnceWith('heavy');
    expect(onChangeMode).toHaveBeenCalledExactlyOnceWith('cheat');
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('rechecks Premium if access changes while choosing an intensity', async () => {
    const { onChangeMode, onChangeIntensity } = await renderPicker({
      mode: 'cheat',
      intensity: 'light',
    });
    await userEvent.setup().click(row('mode.cheat'));
    expect(row('cheatIntensity.light')).toHaveAttribute('aria-checked', 'true');
    mocks.locked.mockReturnValue(true);
    await userEvent.setup().click(row('cheatIntensity.heavy'));
    expect(mocks.requirePremium).toHaveBeenCalledTimes(2);
    expect(onChangeIntensity).not.toHaveBeenCalled();
    expect(onChangeMode).not.toHaveBeenCalled();
  });

  it('uses one menu for the plus and current mode, and returns keyboard focus to the opener', async () => {
    const user = userEvent.setup();
    const { onChangeMode } = await renderPicker({ mode: 'normal' });
    await user.keyboard('{Escape}');
    await waitFor(() => expect(trigger()).toHaveFocus());
    const name = screen.getByRole('button', { name: 'mode.normal' });
    name.focus();
    await user.keyboard('{ArrowDown}');
    expect(row('mode.normal')).toHaveFocus();
    await user.keyboard('{ArrowDown}{ArrowRight}');
    expect(row('cheatIntensity.light')).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(row('mode.cheat')).toHaveFocus();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(name).toHaveFocus());
    expect(onChangeMode).not.toHaveBeenCalled();
  });

  it('dismisses the intensity step without selecting it and reopens at the root', async () => {
    const user = userEvent.setup();
    const { onChangeMode, onChangeIntensity } = await renderPicker();
    await user.click(row('mode.cheat'));
    await user.click(document.body);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(onChangeMode).not.toHaveBeenCalled();
    expect(onChangeIntensity).not.toHaveBeenCalled();
    await user.click(trigger());
    expect(row('mode.manual')).toHaveAttribute('aria-checked', 'true');
  });

  it('dismisses from outside without moving focus off an active text field', async () => {
    const user = userEvent.setup();
    render(<textarea data-meal-input="" />);
    const field = screen.getByRole('textbox');
    await user.click(field);
    const { onChangeMode } = await renderPicker({ mode: 'normal' });
    expect(field).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'close' }));
    expect(screen.queryByRole('menu')).toBeNull();
    expect(field).toHaveFocus();
    expect(onChangeMode).not.toHaveBeenCalled();
  });

  it('opens the intensity chooser without a second tap landing on a new row', async () => {
    const { onChangeMode } = await renderPicker();
    const menu = screen.getByRole('menu');
    const cheat = row('mode.cheat');
    const point = document.elementFromPoint;
    document.elementFromPoint = () => cheat;
    menu.setPointerCapture = vi.fn();
    menu.hasPointerCapture = () => true;
    const gesture = (type: string) =>
      fireEvent(
        cheat,
        Object.assign(new MouseEvent(type, { bubbles: true, button: 0 }), {
          isPrimary: true,
          pointerId: 12,
          pointerType: 'touch',
        })
      );
    try {
      gesture('pointerdown');
      gesture('pointerup');
      const touch = new Event('touchend', { bubbles: true, cancelable: true });
      fireEvent(cheat, touch);
      expect(touch.defaultPrevented).toBe(true);
      expect(row('cheatIntensity.light')).toBeInTheDocument();
      expect(onChangeMode).not.toHaveBeenCalled();
    } finally {
      document.elementFromPoint = point;
    }
  });

  it('selects where the finger lifts and clears a cancelled drag', async () => {
    const { onChangeMode } = await renderPicker();
    const menu = screen.getByRole('menu');
    const normal = row('mode.normal');
    const manual = row('mode.manual');
    let target = normal;
    const point = document.elementFromPoint;
    document.elementFromPoint = () => target;
    menu.setPointerCapture = vi.fn();
    menu.hasPointerCapture = () => true;
    const send = (type: string) =>
      fireEvent(
        menu,
        Object.assign(new MouseEvent(type, { bubbles: true, button: 0 }), {
          isPrimary: true,
          pointerId: 1,
          pointerType: 'touch',
        })
      );
    try {
      send('pointerdown');
      expect(normal).toHaveAttribute('data-highlighted');
      send('lostpointercapture');
      expect(normal).not.toHaveAttribute('data-highlighted');
      expect(onChangeMode).not.toHaveBeenCalled();
      send('pointerdown');
      target = manual;
      send('pointermove');
      expect(normal).not.toHaveAttribute('data-highlighted');
      expect(manual).toHaveAttribute('data-highlighted');
      send('pointerup');
      expect(onChangeMode).toHaveBeenCalledExactlyOnceWith('manual');
    } finally {
      document.elementFromPoint = point;
    }
  });
});
