// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Header } from '../header';
import { PricingRequestContext } from '../pricing/checkout/request-context';

const openDialog = vi.fn();
const track = vi.fn();
const flushSync = vi.hoisted(() => vi.fn());
vi.mock('react-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-dom')>();
  flushSync.mockImplementation(actual.flushSync);
  return { ...actual, flushSync };
});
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

type Row = { top: number; bottom: number } | 'no-box';

function stubLayout(layout: { rows: Row[]; room: number }) {
  const { rows } = layout;
  const elements = rows.map(() => {
    const element = document.createElement('div');
    element.dataset.storeActions = '';
    document.body.append(element);
    return element;
  });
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
        const row = rows[elements.indexOf(this as HTMLDivElement)];
        if (row === 'no-box') return rect(0, 0);
        if (row) return rect(row.top, row.bottom);
        if (this.tagName === 'HEADER') return rect(0, 70);
        return rect(0, 0);
      }),
    vi
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockImplementation(function (this: HTMLElement) {
        return this.parentElement?.tagName === 'HEADER' ? layout.room : 0;
      }),
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(120),
  ];
  return () => {
    for (const spy of spies) spy.mockRestore();
    for (const element of elements) element.remove();
  };
}

const ROW_HEIGHT = 52;
const rowEndingAt = (bottom: number) => ({ top: bottom - ROW_HEIGHT, bottom });
const rowStartingAt = (top: number) => ({ top, bottom: top + ROW_HEIGHT });
const WELL_ABOVE = rowEndingAt(-400);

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

  it('shows the badge once the hero actions are well above the viewport', async () => {
    const restore = stubLayout({ rows: [WELL_ABOVE], room: 400 });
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

  it.each<[string, Row[], number]>([
    ['the hero actions are still in view', [rowEndingAt(300)], 400],
    ['the hero actions sit in the gap above the bar', [rowEndingAt(10)], 400],
    ['the hero actions have only just left the top', [rowEndingAt(-40)], 400],
    [
      'the closing actions are just below the fold',
      [WELL_ABOVE, rowStartingAt(window.innerHeight + 40)],
      400,
    ],
    [
      'the closing actions are on screen',
      [WELL_ABOVE, rowStartingAt(window.innerHeight - 200)],
      400,
    ],
    ['the row has no room for it', [WELL_ABOVE], 100],
    ['the only page actions have no layout box', ['no-box'], 400],
  ])('keeps the badge out of the header while %s', (_, rows, room) => {
    const restore = stubLayout({ rows, room });
    render(<Header />);
    const store = screen.getByRole('link', { name: 'appStore' });
    expect(store.closest('[inert]')).not.toBeNull();
    restore();
  });

  it('settles the badge within the scroll event that moves the rows', () => {
    const rows: Row[] = [rowEndingAt(300)];
    const restore = stubLayout({ rows, room: 400 });
    render(<Header />);
    const slot = screen
      .getByRole('link', { name: 'appStore' })
      .closest('[data-shown]');
    expect(slot).toHaveAttribute('data-shown', 'false');
    rows[0] = WELL_ABOVE;
    fireEvent.scroll(window);
    expect(slot).toHaveAttribute('data-shown', 'true');
    rows[0] = rowEndingAt(-40);
    fireEvent.scroll(window);
    expect(slot).toHaveAttribute('data-shown', 'false');
    expect(slot).toHaveAttribute('inert');
    restore();
  });

  it('only flushes a render when a scroll changes whether the badge shows', () => {
    const rows: Row[] = [rowEndingAt(300)];
    const restore = stubLayout({ rows, room: 400 });
    render(<Header />);
    flushSync.mockClear();
    fireEvent.scroll(window);
    fireEvent.scroll(window);
    expect(flushSync).not.toHaveBeenCalled();
    rows[0] = WELL_ABOVE;
    fireEvent.scroll(window);
    fireEvent.scroll(window);
    expect(flushSync).toHaveBeenCalledTimes(1);
    restore();
  });

  it('reads the row width on entering the badge region and on resize, not on every scroll', () => {
    const layout = { rows: [rowEndingAt(300)] as Row[], room: 400 };
    const restore = stubLayout(layout);
    const getStyle = vi.spyOn(window, 'getComputedStyle');
    const { container } = render(<Header />);
    const row = container.querySelector('header > div');
    const widthReads = () =>
      getStyle.mock.calls.filter(([element]) => element === row).length;
    const slot = screen
      .getByRole('link', { name: 'appStore' })
      .closest('[data-shown]');
    getStyle.mockClear();
    fireEvent.scroll(window);
    expect(widthReads()).toBe(0);

    layout.rows[0] = WELL_ABOVE;
    fireEvent.scroll(window);
    fireEvent.scroll(window);
    fireEvent.scroll(window);
    expect(slot).toHaveAttribute('data-shown', 'true');
    expect(widthReads()).toBe(1);

    layout.room = 100;
    fireEvent(window, new Event('resize'));
    expect(slot).toHaveAttribute('data-shown', 'false');
    fireEvent.scroll(window);
    expect(widthReads()).toBe(2);

    layout.room = 400;
    fireEvent(window, new Event('resize'));
    expect(slot).toHaveAttribute('data-shown', 'true');
    expect(widthReads()).toBe(3);

    layout.rows[0] = rowEndingAt(300);
    fireEvent.scroll(window);
    expect(slot).toHaveAttribute('data-shown', 'false');
    layout.rows[0] = WELL_ABOVE;
    fireEvent.scroll(window);
    expect(slot).toHaveAttribute('data-shown', 'true');
    expect(widthReads()).toBe(4);
    getStyle.mockRestore();
    restore();
  });

  it('fades the badge in at its full width but takes it away at once', async () => {
    const restore = stubLayout({ rows: [WELL_ABOVE], room: 400 });
    const { unmount } = render(<Header />);
    const shown = screen
      .getByRole('link', { name: 'appStore' })
      .closest('[data-shown]');
    await waitFor(() => expect(shown).toHaveAttribute('data-shown', 'true'));
    expect(shown).toHaveClass(
      'grid-cols-[1fr]',
      'transition-opacity',
      'duration-300'
    );
    expect(shown?.className).not.toMatch(/grid-template-columns/);
    expect(shown?.firstElementChild).not.toHaveClass('overflow-hidden');
    unmount();
    restore();
    render(<Header />);
    const hidden = screen
      .getByRole('link', { name: 'appStore' })
      .closest('[data-shown]');
    expect(hidden).toHaveAttribute('data-shown', 'false');
    expect(hidden).toHaveClass('transition-none');
    expect(hidden).not.toHaveClass('duration-300');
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
