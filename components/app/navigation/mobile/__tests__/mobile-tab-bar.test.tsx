// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShellSkeleton } from '@/components/app/shell/app-shell-skeleton';
import { MobileTabBar } from '../mobile-tab-bar';

const mocks = vi.hoisted(() => ({
  pathname: vi.fn(() => '/dashboard'),
  badges: vi.fn((): Record<string, number> => ({})),
  push: vi.fn(),
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
  usePathname: () => mocks.pathname(),
  useRouter: () => ({ push: mocks.push }),
}));
vi.mock('@/hooks/ui/use-nav-badges', () => ({
  useNavBadgeCounts: () => mocks.badges(),
}));
vi.mock('@/components/dashboard/progress/quick-weight-sheet', () => ({
  QuickWeightSheet: ({ open }: { open: boolean }) =>
    open ? <div role="dialog" aria-label="weight-sheet" /> : null,
}));

function tabLinks() {
  const nav = screen.getByRole('navigation', { name: 'navigationLabel' });
  return within(nav).getAllByRole('link');
}

describe('MobileTabBar', () => {
  beforeEach(() => {
    mocks.pathname.mockReturnValue('/dashboard');
    mocks.badges.mockReturnValue({});
    mocks.push.mockReset();
  });

  it('shows the Flutter pill nav: Today, Log, +, Nutrition, Circle', () => {
    render(<MobileTabBar />);

    expect(tabLinks().map((a) => a.getAttribute('aria-label'))).toEqual([
      'today',
      'log',
      'nutrition',
      'circle',
    ]);
    expect(tabLinks().map((a) => a.getAttribute('href'))).toEqual([
      '/dashboard',
      '/logging',
      '/nutrition',
      '/circle',
    ]);
    expect(screen.getByRole('button', { name: 'add' })).toBeInTheDocument();
  });

  it.each(['/dashboard', '/nutrition', '/circle/friends'])(
    'fills only the active destination on %s',
    (path) => {
      mocks.pathname.mockReturnValue(path);
      const { container } = render(<MobileTabBar />);
      expect(container.querySelectorAll('[data-tab-selection]')).toHaveLength(
        1
      );
      const current = tabLinks().filter((a) => a.getAttribute('aria-current'));
      expect(current).toHaveLength(1);
      expect(current[0]).toHaveAttribute('href', '/' + path.split('/')[1]);
      for (const link of tabLinks()) {
        expect(link.textContent).toBe('');
        expect(link.querySelector('svg')).toHaveAttribute(
          'fill',
          link === current[0] ? 'currentColor' : 'none'
        );
      }
    }
  );

  it('moves the fill between tabs and restores it after Log', () => {
    const { container, rerender } = render(<MobileTabBar />);
    for (const path of ['/circle', '/dashboard', '/logging', '/dashboard']) {
      mocks.pathname.mockReturnValue(path);
      rerender(<MobileTabBar />);
      const filled = container.querySelectorAll('a svg[fill="currentColor"]');
      if (path === '/logging') {
        expect(container).toBeEmptyDOMElement();
        continue;
      }
      expect(filled).toHaveLength(1);
      expect(filled[0].closest('a')).toHaveAttribute('href', path);
    }
  });

  it('leaves every tab unselected outside the tab routes', () => {
    mocks.pathname.mockReturnValue('/settings');
    const { container } = render(<MobileTabBar />);
    expect(container.querySelector('[data-tab-selection]')).toBeNull();
    expect(tabLinks().some((a) => a.hasAttribute('aria-current'))).toBe(false);
  });

  it('hides on desktop and while a text field has focus', () => {
    render(<MobileTabBar />);

    expect(screen.getByRole('navigation')).toHaveClass(
      'md:hidden',
      'typing:hidden'
    );
  });

  it('reserves the same bar and raised button while the session loads', async () => {
    render(await AppShellSkeleton());
    const placeholder = screen.getByRole('status').lastElementChild!;
    render(<MobileTabBar />);
    const nav = screen.getByRole('navigation');
    expect(placeholder).toHaveClass('pt-2', 'px-2', 'md:hidden');
    expect(placeholder.firstElementChild?.getAttribute('style')).toEqual(
      nav.firstElementChild?.getAttribute('style')
    );
    expect(placeholder.querySelector('path')?.getAttribute('d')).toEqual(
      nav.querySelector('path')?.getAttribute('d')
    );
    expect(placeholder.querySelector('span')?.getAttribute('style')).toEqual(
      within(nav).getByRole('button').closest('li')?.getAttribute('style')
    );
    expect(placeholder.querySelector('button, a')).toBeNull();
  });

  it('dots the Circle tab while invites are pending', () => {
    mocks.badges.mockReturnValue({ groups: 2 });
    render(<MobileTabBar />);

    const circle = tabLinks().find((a) => a.getAttribute('href') === '/circle');
    expect(circle?.querySelector('.bg-kallo-accent')).not.toBeNull();
  });

  it('opens Add in place and goes to the feed only after choosing meal', async () => {
    const user = userEvent.setup();
    render(<MobileTabBar />);
    await user.click(screen.getByRole('button', { name: 'add' }));

    const menu = await screen.findByRole('menu');
    expect(menu).toHaveClass('motion-reduce:animate-none!');
    for (const [name, icon] of [
      [/logMeal/, 'lucide-pencil-line'],
      [/logWeight/, 'lucide-gauge'],
    ] as const) {
      const row = within(menu).getByRole('menuitem', { name });
      expect(row.querySelector('svg')).toHaveClass(icon);
      expect(row.querySelector('svg')).toHaveAttribute('fill', 'none');
    }
    expect(mocks.push).not.toHaveBeenCalled();
    await user.click(within(menu).getByRole('menuitem', { name: /logMeal/ }));
    expect(mocks.push).toHaveBeenCalledWith('/logging');
  });

  it('Log weight swaps the Add menu for the weigh-in sheet', async () => {
    const user = userEvent.setup();
    render(<MobileTabBar />);
    await user.click(screen.getByRole('button', { name: 'add' }));
    await user.click(
      within(await screen.findByRole('menu')).getByRole('menuitem', {
        name: /logWeight/,
      })
    );

    expect(
      await screen.findByRole('dialog', { name: 'weight-sheet' })
    ).toBeInTheDocument();
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it('returns focus to the + button when the Add menu closes', async () => {
    const user = userEvent.setup();
    render(<MobileTabBar />);
    const plus = screen.getByRole('button', { name: 'add' });
    await user.click(plus);
    await screen.findByRole('menu');

    await user.keyboard('{Escape}');

    await waitFor(() => expect(plus).toHaveFocus());
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it('steps aside on the full-screen logging feed', () => {
    mocks.pathname.mockReturnValue('/logging');
    const { container, unmount } = render(<MobileTabBar />);
    expect(container).toBeEmptyDOMElement();
    unmount();

    mocks.pathname.mockReturnValue('/logging/anything');
    expect(render(<MobileTabBar />).container).toBeEmptyDOMElement();
  });
});
