import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Header } from '../header';
import { PricingRequestContext } from '../pricing/checkout/request-context';

vi.mock('@/components/auth/auth-provider', () => ({
  useAuthDialog: () => ({ openDialog: vi.fn() }),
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

describe('Header', () => {
  it('offers sign in and sign up on the landing page', () => {
    render(<Header />);
    expect(screen.getByRole('button', { name: 'signIn' })).toBeInTheDocument();
    expect(screen.getByText('getStarted')).toBeInTheDocument();
  });

  it('offers sign in and sign up to a signed-out visitor on /pricing', () => {
    onPricing(null);
    expect(screen.getByRole('button', { name: 'signIn' })).toBeInTheDocument();
  });

  it('drops the sign in and sign up prompts for a signed-in visitor on /pricing', () => {
    onPricing('user-1');
    expect(screen.queryByRole('button', { name: 'signIn' })).toBeNull();
    expect(screen.queryByText('getStarted')).toBeNull();
    expect(screen.queryByText('getStartedShort')).toBeNull();
    expect(screen.getByText('pricing')).toBeInTheDocument();
  });
});
