// @vitest-environment jsdom
import {
  ActivityFilled,
  HeartFilled,
  LayoutDashboardFilled,
  NotebookPenFilled,
  UsersRoundFilled,
} from '@kallo/icons';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as navigation from '@/i18n/navigation';
import { SIDEBAR_STATE_COOKIE } from '@/lib/sidebar/cookies';
import { MainSidebar } from '../main-sidebar';

const { unseenCountMock } = vi.hoisted(() => ({
  unseenCountMock: vi.fn(() => 0),
}));

vi.mock('@/hooks/theme/use-theme-choice', () => ({
  useThemeChoice: () => ['system', vi.fn()],
}));
vi.mock('@/lib/infra/supabase/client', () => ({
  createClient: () => ({
    auth: {
      signOut: vi.fn(),
    },
  }),
}));

// The nav's invite-count badge is out of scope here; stub it so the component
// doesn't require a QueryClientProvider.
vi.mock('@/hooks/social/sharing/use-meal-share-invites', () => ({
  useMealShareInviteCount: () => 0,
}));

// Activity badge — same reason as the invite count above, but drivable: the
// rail dots the Activity row from it.
vi.mock('@/hooks/notifications/use-notification-badge', () => ({
  useUnseenNotificationCount: () => unseenCountMock(),
}));

describe('MainSidebar (back-compat re-export of DesktopSidebar)', () => {
  afterEach(() => {
    document.cookie = `${SIDEBAR_STATE_COOKIE}=; Max-Age=0; Path=/`;
    unseenCountMock.mockReturnValue(0);
  });

  it('keeps the logo toggle focused and collapsed until activated', async () => {
    const user = userEvent.setup();
    render(<MainSidebar initialState="closed" />);
    const toggle = screen.getByRole('button', { name: 'expandSidebar' });
    await user.tab();
    expect(toggle).toHaveFocus();
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).not.toHaveAttribute('aria-pressed');
    expect(toggle.querySelector('svg[aria-label="Kallo"]')).toBeInTheDocument();
    expect(toggle.querySelector('.lucide-panel-left-open')).toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(toggle).toHaveFocus();
    expect(toggle).toHaveAccessibleName('collapseSidebar');
    expect(toggle).not.toHaveAttribute('aria-pressed');
    expect(
      toggle.querySelector('.lucide-panel-left-close')
    ).toBeInTheDocument();
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard(' ');
    expect(toggle).toHaveFocus();
    expect(toggle).toHaveAccessibleName('expandSidebar');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('peeks when focus moves from the logo to a link without losing focus or pinning', async () => {
    const user = userEvent.setup();
    render(<MainSidebar initialState="closed" />);
    const toggle = screen.getByRole('button', { name: 'expandSidebar' });
    const dashboard = screen.getByRole('link', { name: 'dashboard' });
    await user.tab();
    await user.tab();
    expect(dashboard).toHaveFocus();
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(toggle).toHaveAccessibleName('keepSidebarOpen');
    expect(toggle).not.toHaveAttribute('aria-pressed');
    expect(toggle.querySelector('.lucide-panel-left-open')).toBeInTheDocument();
    expect(document.cookie).not.toContain(SIDEBAR_STATE_COOKIE);
    await user.tab({ shift: true });
    expect(toggle).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(toggle).toHaveAccessibleName('collapseSidebar');
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(document.cookie).toContain(`${SIDEBAR_STATE_COOKIE}=open`);
  });

  it('reserves the collapsed logo for the toggle even in hover mode', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(pointer: fine)' || query.includes('reduced-motion'),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    try {
      const user = userEvent.setup();
      render(<MainSidebar initialState="closed" initialExpandMode="hover" />);
      const toggle = screen.getByRole('button', { name: 'expandSidebar' });
      await user.hover(toggle);
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
      const dashboard = screen.getByRole('link', { name: 'dashboard' });
      await user.hover(dashboard);
      expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await user.unhover(dashboard);
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each(['open', 'closed'] as const)(
    'moves the filled glyph with the route and back while %s',
    (initialState) => {
      const pathname = vi.spyOn(navigation, 'usePathname');
      const destinations = [
        ['dashboard', '/dashboard', LayoutDashboardFilled],
        ['nutrition', '/nutrition', ActivityFilled],
        ['logging', '/logging', NotebookPenFilled],
        ['groups', '/circle/friends', UsersRoundFilled],
        ['activity', '/activity', HeartFilled],
      ] as const;
      try {
        const view = render(<MainSidebar initialState={initialState} />);
        for (const [current, path, Filled] of [
          ...destinations,
          destinations[0],
        ]) {
          pathname.mockReturnValue(path);
          view.rerender(<MainSidebar initialState={initialState} />);
          for (const [name] of destinations) {
            const link = screen.getByRole('link', { name });
            const active = name === current;
            expect(link.getAttribute('aria-current')).toBe(
              active ? 'page' : null
            );
            expect(link.querySelector('svg')).toHaveAttribute(
              'fill',
              active ? 'currentColor' : 'none'
            );
          }
          const solid = render(<Filled />);
          expect(
            screen.getByRole('link', { name: current }).querySelector('path')
              ?.outerHTML
          ).toBe(solid.container.querySelector('path')?.outerHTML);
          solid.unmount();
        }
      } finally {
        pathname.mockRestore();
      }
    }
  );

  it('renders the nutrition link, not tracking', () => {
    render(
      <MainSidebar
        user={{
          email: 'tester@example.com',
          displayName: null,
          avatarUrl: null,
        }}
      />
    );

    expect(screen.getByRole('link', { name: 'nutrition' })).toHaveAttribute(
      'href',
      '/nutrition'
    );
    expect(
      screen.queryByRole('link', { name: 'tracking' })
    ).not.toBeInTheDocument();
    expect(
      document.querySelector('a[href="/tracking"]')
    ).not.toBeInTheDocument();
  });

  it('renders the current user identity instead of a hard-coded account', () => {
    render(
      <MainSidebar userDisplayName="Khoi Vo" userEmail="khoi@example.com" />
    );

    expect(screen.getByText('Khoi Vo')).toBeInTheDocument();
    expect(screen.getByText('khoi@example.com')).toBeInTheDocument();
    expect(screen.queryByText('VMKHOIII')).not.toBeInTheDocument();
    expect(screen.queryByText('minhkhoitdn@gmail.com')).not.toBeInTheDocument();
  });

  it('badges the activity row only while notifications are unseen', () => {
    const quiet = render(<MainSidebar />);
    expect(
      quiet.container.querySelectorAll('a[href="/activity"] .bg-kallo-accent')
    ).toHaveLength(0);
    quiet.unmount();

    unseenCountMock.mockReturnValue(2);
    const badged = render(<MainSidebar />);

    expect(
      badged.container.querySelectorAll('a[href="/activity"] .bg-kallo-accent')
    ).toHaveLength(1);
  });
});
