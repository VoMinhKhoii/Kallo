// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AiConsentDialog } from '@/components/privacy/ai-consent-dialog';
import { SharingChoiceDialog } from '@/components/privacy/sharing-choice-dialog';

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, ...props }: React.ComponentProps<'a'>) => (
    <a {...props}>{children}</a>
  ),
}));

const NARROWING =
  /max-w-|text-balance|text-pretty|truncate|line-clamp|whitespace-nowrap|place-items-center|w-fit/;

function narrowingClasses(element: HTMLElement, stop: HTMLElement) {
  const found: string[] = [];
  for (
    let node: HTMLElement | null = element;
    node && node !== stop;
    node = node.parentElement
  ) {
    found.push(...node.className.split(/\s+/).filter((c) => NARROWING.test(c)));
  }
  return found;
}

afterEach(cleanup);

describe.each([
  [
    'AI consent',
    'updated',
    () => (
      <AiConsentDialog
        notice={{ open: true, saving: false, failed: false, updated: true }}
        onContinue={vi.fn()}
        onNotNow={vi.fn()}
      />
    ),
  ],
  [
    'sharing choice',
    'title',
    () => (
      <SharingChoiceDialog
        open
        saving={null}
        failed={false}
        onChoose={vi.fn()}
        onCancel={vi.fn()}
      />
    ),
  ],
])('%s dialog at narrow widths', (_name, heading, dialog) => {
  it('lets the title take the full text width and wrap normally', () => {
    render(dialog());
    const content = screen.getByRole('alertdialog');
    const title = screen.getByRole('heading', { name: heading });

    expect(narrowingClasses(title, content)).toEqual([]);
    expect(title.parentElement?.className).toContain('text-left');
  });

  it('wraps button labels instead of cutting them off', () => {
    render(dialog());

    for (const button of screen.getAllByRole('button')) {
      expect(button.className).toContain('whitespace-normal');
      expect(button.className).toContain('h-auto');
    }
  });
});
