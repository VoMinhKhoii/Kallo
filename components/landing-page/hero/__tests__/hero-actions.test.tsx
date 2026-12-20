import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HeroActions } from '../hero-actions';

const track = vi.fn();
vi.mock('@/lib/infra/telemetry/analytics/track', () => ({
  track: (...args: unknown[]) => track(...args),
}));
vi.mock('@/components/auth/auth-provider', () => ({
  useAuthDialog: () => ({ openDialog: vi.fn() }),
}));

const APP_STORE = 'https://apps.apple.com/app/id6775761392';
const ANDROID_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

function renderOn(userAgent: string) {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<HeroActions />, { wrapper });
}

afterEach(() => {
  vi.restoreAllMocks();
  track.mockReset();
});

describe('HeroActions', () => {
  it('leads with the App Store off Android and keeps the web and the waitlist in reach', async () => {
    renderOn(IPHONE_UA);
    const store = screen.getByRole('link', { name: /appStore/ });
    expect(store).toHaveAttribute('href', APP_STORE);
    expect(screen.getByRole('link', { name: /useWeb/ })).toHaveAttribute(
      'href',
      '/en?auth=sign-up'
    );

    const toggle = screen.getByRole('button', { name: 'androidToggle' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(
      screen.queryByPlaceholderText('placeholder')
    ).not.toBeInTheDocument();

    await userEvent.setup().click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByPlaceholderText('placeholder')).toHaveFocus();
  });

  it('records which App Store button was used', async () => {
    renderOn(IPHONE_UA);
    const store = screen.getByRole('link', { name: /appStore/ });
    store.addEventListener('click', (event) => event.preventDefault());
    await userEvent.setup().click(store);
    expect(track).toHaveBeenCalledWith('app_store_clicked', {
      placement: 'hero',
    });
  });

  it('leads with the Android waitlist on Android and never sends it to a store button', async () => {
    renderOn(ANDROID_UA);
    expect(
      screen.queryByRole('link', { name: /appStore/ })
    ).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /iphoneLink/ })).toHaveAttribute(
      'href',
      APP_STORE
    );
    expect(screen.queryByRole('link', { name: /play\.google/ })).toBeNull();

    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'androidPrimary' }));
    expect(screen.getByPlaceholderText('placeholder')).toHaveFocus();
  });
});
