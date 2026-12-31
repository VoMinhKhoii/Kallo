import {
  type FilledIcon,
  MonitorFilled,
  MoonFilled,
  SunFilled,
  SunsetFilled,
} from '@kallo/icons';
import { type LucideIcon, Monitor, Moon, Sun, Sunset } from 'lucide-react';
import type { ThemeChoice } from '@/lib/core/theme/themes';

/** One icon per Appearance choice, the same wherever the choice is offered. */
export const THEME_ICONS: Record<ThemeChoice, LucideIcon> = {
  system: Monitor,
  light: Sun,
  dark: Moon,
  aurora: Sunset,
};

const FILLED_THEMES: Record<ThemeChoice, FilledIcon> = {
  system: MonitorFilled,
  light: SunFilled,
  dark: MoonFilled,
  aurora: SunsetFilled,
};

export function themeIcon(option: ThemeChoice, selected: ThemeChoice) {
  return option === selected ? FILLED_THEMES[option] : THEME_ICONS[option];
}
