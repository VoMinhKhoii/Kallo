import type { KeyboardEvent } from 'react';
import type { ProgressView } from '@/lib/domain/dashboard/progress/progress';

export function moveFocus(
  event: KeyboardEvent<HTMLElement>,
  view?: ProgressView
) {
  const across = view === 'ninetyDays' ? 7 : 1;
  const down = view === 'month' ? 7 : 1;
  const steps: Record<string, number> = {
    ArrowLeft: -across,
    ArrowRight: across,
    ArrowUp: -down,
    ArrowDown: down,
    Home: -Infinity,
    End: Infinity,
  };
  const step = steps[event.key];
  if (!step || event.altKey || event.ctrlKey || event.metaKey) return;
  const buttons = Array.from(event.currentTarget.querySelectorAll('button'));
  const index = buttons.indexOf(event.target as HTMLButtonElement);
  if (index < 0) return;
  event.preventDefault();
  buttons[Math.max(0, Math.min(buttons.length - 1, index + step))]?.focus();
}
