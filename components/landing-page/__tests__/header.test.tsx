import { render, screen } from '@testing-library/react';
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

afterEach(() => {
  openDialog.mockReset();
  track.mockReset();
  window.scrollY = 0;
});

describe('Header', () => {
  it('leads with the App Store badge on the landing page', async () => {
    render(<Header />);
    const store = screen.getByRole('link', { name: 'appStore' });
    expect(store).toHaveAttribute(
      'href',
      'https://apps.apple.com/app/id6775761392'
    );
    expect(screen.getByRole('img', { name: 'appStore' })).toHaveAttribute(
      'src',
      '/landing/app-store-en.svg'
    );
    expect(screen.queryByText('getStarted')).toBeNull();
    expect(screen.queryByText('getStartedShort')).toBeNull();
    store.addEventListener('click', (event) => event.preventDefault());
    await userEvent.setup().click(store);
    expect(track).toHaveBeenCalledWith('app_store_clicked', {
      placement: 'header',
    });
  });

  it('keeps sign in on every width behind the start here label', async () => {
    render(<Header />);
    const start = screen.getByRole('button', { name: 'startHere' });
    expect(start.className).not.toMatch(/(^|\s)hidden(\s|$)/);
    expect(screen.queryByRole('button', { name: 'signIn' })).toBeNull();
    await userEvent.setup().click(start);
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
