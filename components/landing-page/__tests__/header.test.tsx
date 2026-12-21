import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Header } from '../header';
import { PricingRequestContext } from '../pricing/checkout/request-context';

const openDialog = vi.fn();
const track = vi.fn();
vi.mock('@/components/auth/auth-provider', () => ({
  useAuthDialog: () => ({ openDialog }),
}));
vi.mock('@/lib/infra/telemetry/analytics/track', () => ({
  track: (...args: unknown[]) => track(...args),
}));
vi.mock('../locale-switcher', () => ({ LocaleSwitcher: () => null }));
vi.mock('../theme-switcher', () => ({ ThemeSwitcher: () => null }));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

function onPricing(userId: string | null) {
  return render(
    <PricingRequestContext
      value={{ visitor: { userId, from: null }, applyVisitor: vi.fn() }}
    >
      <Header standalone />
    </PricingRequestContext>
  );
}

function stubLayout({
  actionsBottom,
  room,
  hidden = false,
}: {
  actionsBottom: number;
  room: number;
  hidden?: boolean;
}) {
  const actions = document.createElement('div');
  actions.dataset.storeActions = '';
  document.body.append(actions);
  const rect = (top: number, bottom: number) =>
    ({
      top,
      bottom,
      left: 0,
      right: 0,
      width: 0,
      height: bottom - top,
    }) as DOMRect;
  const spies = [
    vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        if (this === actions)
          return hidden ? rect(0, 0) : rect(actionsBottom - 52, actionsBottom);
        if (this.tagName === 'HEADER') return rect(0, 80);
        return rect(0, 0);
      }),
    vi
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockImplementation(function (this: HTMLElement) {
        return this.parentElement?.tagName === 'HEADER' ? room : 0;
      }),
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(120),
  ];
  return () => {
    for (const spy of spies) spy.mockRestore();
    actions.remove();
  };
}

afterEach(() => {
  openDialog.mockReset();
  track.mockReset();
  window.scrollY = 0;
});

describe('Header', () => {
  it('keeps the App Store badge out of the header at rest', () => {
    render(<Header />);
    const store = screen.getByRole('link', { name: 'appStore' });
    expect(store.closest('[inert]')).not.toBeNull();
    expect(screen.queryByText('getStarted')).toBeNull();
    expect(screen.queryByText('getStartedShort')).toBeNull();
  });

  it('shows the badge once the page actions are behind the header', async () => {
    const restore = stubLayout({ actionsBottom: -40, room: 400 });
    render(<Header />);
    const store = screen.getByRole('link', { name: 'appStore' });
    await waitFor(() => expect(store.closest('[inert]')).toBeNull());
    expect(store).toHaveAttribute(
      'href',
      'https://apps.apple.com/app/id6775761392'
    );
    expect(screen.getByRole('img', { name: 'appStore' })).toHaveAttribute(
      'src',
      '/landing/app-store-en.svg'
    );
    store.addEventListener('click', (event) => event.preventDefault());
    await userEvent.setup().click(store);
    expect(track).toHaveBeenCalledWith('app_store_clicked', {
      placement: 'header',
    });
    restore();
  });

  it.each([
    ['the page actions are still in view', { actionsBottom: 300, room: 400 }],
    ['the row has no room for it', { actionsBottom: -40, room: 100 }],
    [
      'the only page actions have no layout box',
      { actionsBottom: 0, room: 400, hidden: true },
    ],
  ])('keeps the badge out of the header while %s', (_, layout) => {
    const restore = stubLayout(layout);
    render(<Header />);
    const store = screen.getByRole('link', { name: 'appStore' });
    expect(store.closest('[inert]')).not.toBeNull();
    restore();
  });

  it('keeps sign in on one row with the switchers at every width', async () => {
    const { container } = render(<Header />);
    const signIn = screen.getByRole('button', { name: 'signIn' });
    expect(signIn.className).not.toMatch(/(^|\s)hidden(\s|$)/);
    expect(container.innerHTML).not.toMatch(/flex-wrap|contents/);
    await userEvent.setup().click(signIn);
    expect(openDialog).toHaveBeenCalledWith('sign-in');
  });

  it('stays clear at rest and takes the surface once scrolled', () => {
    const { container, unmount } = render(<Header />);
    expect(container.querySelector('header')).not.toHaveClass(
      'bg-kallo-surface/80'
    );
    unmount();
    window.scrollY = 200;
    const scrolled = render(<Header />).container.querySelector('header');
    expect(scrolled).toHaveClass('bg-kallo-surface/80', 'md:bg-transparent');
  });

  it('offers sign in and sign up to a signed-out visitor on /pricing', () => {
    onPricing(null);
    expect(screen.getByRole('button', { name: 'signIn' })).toBeInTheDocument();
    expect(screen.getByText('getStarted')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'appStore' })).toBeNull();
  });

  it('drops the sign in and sign up prompts for a signed-in visitor on /pricing', () => {
    onPricing('user-1');
    expect(screen.queryByRole('button', { name: 'signIn' })).toBeNull();
    expect(screen.queryByText('getStarted')).toBeNull();
    expect(screen.queryByText('getStartedShort')).toBeNull();
    expect(screen.queryByRole('link', { name: 'appStore' })).toBeNull();
    expect(screen.getByText('pricing')).toBeInTheDocument();
  });
});
