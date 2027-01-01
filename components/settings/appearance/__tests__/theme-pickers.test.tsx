// @vitest-environment jsdom
import {
  MonitorFilled,
  MoonFilled,
  SunFilled,
  SunsetFilled,
} from '@kallo/icons';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ThemeMenuRadio } from '../theme-menu-radio';
import { ThemeSegments } from '../theme-segments';

vi.mock('@/hooks/theme/use-theme-choice', () => ({
  useThemeChoice: () => useState('system'),
}));

const themes = [
  ['system', MonitorFilled],
  ['light', SunFilled],
  ['dark', MoonFilled],
  ['aurora', SunsetFilled],
] as const;

async function expectFillFollowsChoice(role: 'button' | 'menuitemradio') {
  const user = userEvent.setup();
  const option = (theme: string) => screen.getByRole(role, { name: theme });
  for (const [chosen, Filled] of [...themes, themes[0]]) {
    await user.click(option(chosen));
    for (const [theme] of themes) {
      expect(option(theme).querySelector('svg')).toHaveAttribute(
        'fill',
        theme === chosen ? 'currentColor' : 'none'
      );
    }
    const solid = render(<Filled />);
    expect(option(chosen).querySelector('path')?.outerHTML).toBe(
      solid.container.querySelector('path')?.outerHTML
    );
    solid.unmount();
  }
}

it('fills only the chosen theme in the phone account sheet', async () => {
  render(<ThemeSegments />);
  await expectFillFollowsChoice('button');
});

it('fills only the chosen theme in the desktop account menu', async () => {
  render(
    <DropdownMenu defaultOpen>
      <DropdownMenuTrigger>menu</DropdownMenuTrigger>
      <DropdownMenuContent>
        <ThemeMenuRadio />
      </DropdownMenuContent>
    </DropdownMenu>
  );
  await expectFillFollowsChoice('menuitemradio');
});
