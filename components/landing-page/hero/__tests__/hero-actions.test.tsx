// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DownloadClose } from '@/components/landing-page/showcase/download-close';
import { DownloadActions } from '../download-actions';

const track = vi.fn();
const openDialog = vi.fn();
vi.mock('@/lib/infra/telemetry/analytics/track', () => ({
  track: (...args: unknown[]) => track(...args),
}));
vi.mock('@/components/auth/auth-provider', () => ({
  useAuthDialog: () => ({ openDialog }),
}));

const APP_STORE = 'https://apps.apple.com/app/id6775761392';
function renderActions(placement: 'hero' | 'close') {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(
    placement === 'hero' ? (
      <DownloadActions placement="hero" />
    ) : (
      <DownloadClose />
    ),
    {
      wrapper,
    }
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  track.mockReset();
  openDialog.mockReset();
});

describe.each(['hero', 'close'] as const)(
  '%s download actions',
  (placement) => {
    it('shows the badge, web signup and Android email input together on first paint', () => {
      renderActions(placement);
      const badge = screen.getByRole('img', { name: 'appStore' });
      expect(badge).toHaveAttribute('src', '/landing/app-store-en.svg');
      expect(badge.closest('a')).toHaveAttribute('href', APP_STORE);
      const field = screen.getByRole('textbox');
      expect(field).toBeVisible();
      expect(field).not.toHaveFocus();
      expect(field).toHaveAttribute(
        'id',
        placement === 'hero' ? 'hero-waitlist-email' : 'cta-waitlist-email'
      );
      expect(screen.queryByText('privacy')).not.toBeInTheDocument();
      expect(screen.queryByText('androidTitle')).not.toBeInTheDocument();
      expect(screen.queryByText('androidBody')).not.toBeInTheDocument();
      expect(field).toHaveAttribute('type', 'email');
      expect(screen.getByRole('button', { name: /submit/ })).toBeVisible();
      expect(screen.getByRole('link', { name: /useWeb/ })).toHaveAttribute(
        'href',
        '/en?auth=sign-up'
      );
    });

    it('keeps web signup a text link, not a second button', () => {
      renderActions(placement);
      const web = screen.getByRole('link', { name: /useWeb/ });
      expect(web.className).not.toMatch(/(^|\s)(border|bg-|shadow)/);
    });

    it('sets the web link at 16px from the smallest phones up', () => {
      renderActions(placement);
      const web = screen.getByRole('link', { name: /useWeb/ });
      expect(web).toHaveClass('text-base', 'font-semibold', 'text-kallo-text');
      expect(web.className).not.toMatch(/(^|\s)text-sm(\s|$)/);
    });

    it('lightens the painting behind the link only in the light hero', () => {
      renderActions(placement);
      const web = screen.getByRole('link', { name: /useWeb/ });
      if (placement === 'hero') {
        expect(web.className).toMatch(/before:bg-\[radial-gradient/);
        expect(web).toHaveClass('dark:before:hidden');
        expect(web).not.toHaveClass('isolate');
        expect(web.parentElement).toHaveClass('isolate');
      } else {
        expect(web.className).not.toMatch(/before:/);
      }
    });

    it('opens web signup without leaving the landing page', async () => {
      renderActions(placement);
      await userEvent
        .setup()
        .click(screen.getByRole('link', { name: /useWeb/ }));
      expect(openDialog).toHaveBeenCalledWith('sign-up');
    });

    it('records which App Store badge was used', async () => {
      renderActions(placement);
      const store = screen.getByRole('link', { name: /appStore/ });
      store.addEventListener('click', (event) => event.preventDefault());
      await userEvent.setup().click(store);
      expect(track).toHaveBeenCalledWith('app_store_clicked', { placement });
    });
  }
);
