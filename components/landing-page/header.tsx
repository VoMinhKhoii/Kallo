'use client';

import { useTranslations } from 'next-intl';
import { useRef } from 'react';
import { useAuthDialog } from '@/components/auth/auth-provider';
import { KalloWordmark } from '@/components/brand/kallo-wordmark';
import { Button } from '@/components/ui/button';
import { useHeaderOverFooter } from '@/hooks/landing/use-header-over-footer';
import { useHeaderScrolled } from '@/hooks/landing/use-header-scrolled';
import { useHeaderStoreBadge } from '@/hooks/landing/use-header-store-badge';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/core/ui/cn';
import { AUTH_CTAS_LIVE } from './cta-hold';
import { AppStoreBadge } from './hero/app-store-badge';
import { LocaleSwitcher } from './locale-switcher';
import { useSignedInVisitor } from './pricing/checkout/request-context';
import { scrollToAnchorId } from './scroll-to-anchor';
import { ThemeSwitcher } from './theme-switcher';

/** The one in-page section. Pricing and Docs are routes. */
const ANCHORS = [{ id: 'features', key: 'features' }] as const;

const NAV_LINK =
  'font-sans-display text-kallo-text text-sm transition-colors hover:text-kallo-text/70';

/**
 * `standalone` is for the headers that are NOT on the landing page — /pricing
 * today. The anchors above are in-page scrolls there and dead links here:
 * `scrollToAnchorId` returns early when the element is missing, so "Why text"
 * on /pricing would swallow the click and read as a broken page. When
 * standalone they become locale-aware links back to the landing section, which
 * is where the reader was trying to go.
 */
export function Header({ standalone = false }: { standalone?: boolean } = {}) {
  const t = useTranslations('landing.header');
  const { openDialog } = useAuthDialog();
  const headerRef = useRef<HTMLElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const badgeSlotRef = useRef<HTMLDivElement>(null);
  const overFooter = useHeaderOverFooter(headerRef);
  const scrolled = useHeaderScrolled();
  const signedIn = useSignedInVisitor();
  const appFirst = !standalone && !signedIn;
  const badgeShown = useHeaderStoreBadge(rowRef, badgeSlotRef);

  const scrollToAnchor =
    (id: string) => (event: React.MouseEvent<HTMLAnchorElement>) => {
      event.preventDefault();
      scrollToAnchorId(id);
    };

  return (
    <header
      // Drops in with CSS (`animate-header-drop`, globals.css), so it is in
      // the server's HTML rather than waiting for JS to fade it in.
      // No fill at rest, so the hero runs up behind it. Once scrolled it takes
      // the desktop bar's surface, since blur alone lost the nav over bright
      // paintings, and the Light footer is the same ink as the header's type.
      // From `md` the bar below carries its own blur and fill once scrolled,
      // and this box stays clear and lets clicks through around it.
      ref={headerRef}
      className={cn(
        'fixed top-0 right-0 left-0 z-50 animate-header-drop transition-colors md:pointer-events-none',
        scrolled
          ? 'backdrop-blur-xl md:backdrop-blur-none'
          : standalone && 'backdrop-blur-xl',
        (scrolled || overFooter) && 'bg-kallo-surface/80 md:bg-transparent'
      )}
    >
      {/* At rest it matches the section measure below it. On desktop it
          lifts off into a floating bar as soon as the page moves. */}
      <div
        ref={rowRef}
        className={cn(
          'mx-auto flex max-w-[86rem] items-center justify-between px-6 py-5 motion-reduce:transition-none sm:px-12 md:pointer-events-auto md:border md:border-transparent md:transition-[max-width,margin,padding,border-radius,border-color,background-color,box-shadow] md:duration-300 md:ease-out',
          scrolled
            ? 'md:mt-3 md:max-w-[min(60rem,calc(100%-2rem))] md:rounded-2xl md:border-kallo-text/10 md:bg-kallo-surface/80 md:px-5 md:py-2 md:shadow-lg md:backdrop-blur-xl'
            : 'lg:px-20'
        )}
      >
        {/* Logo */}
        <div className="flex items-center gap-2">
          <KalloWordmark className="h-5 w-auto text-kallo-text" />
        </div>

        {/* Nav Links */}
        <nav className="hidden items-center gap-8 md:flex">
          {ANCHORS.map((anchor) =>
            standalone ? (
              <Link
                key={anchor.id}
                href={`/#${anchor.id}`}
                className={NAV_LINK}
              >
                {t(anchor.key)}
              </Link>
            ) : (
              <a
                key={anchor.id}
                href={`#${anchor.id}`}
                onClick={scrollToAnchor(anchor.id)}
                className={NAV_LINK}
              >
                {t(anchor.key)}
              </a>
            )
          )}
          <Link href="/pricing" className={NAV_LINK}>
            {t('pricing')}
          </Link>
          <Link href="/docs/overview" className={NAV_LINK}>
            {t('docs')}
          </Link>
        </nav>

        {/* CTA Buttons */}
        <div className="flex items-center gap-2 sm:gap-4">
          <div className="flex items-center gap-1">
            <ThemeSwitcher />
            <LocaleSwitcher />
          </div>
          {!signedIn && standalone && (
            <>
              <Button
                variant="landing-ghost"
                className="hidden font-sans-display sm:block"
                disabled={!AUTH_CTAS_LIVE}
                onClick={() => openDialog('sign-in')}
              >
                {t('signIn')}
              </Button>
              {/* Black, not the brown `header-cta`: the page is black and white
              throughout, the waitlist pill included. */}
              <Button
                variant="landing-ink"
                size="header"
                // Tighter on phones, where the label shares one row with the
                // wordmark and both switchers. Under 400px even that is short of
                // the full label (measured at 360px: ~144px free, 165px needed),
                // so those widths get the short one.
                className="whitespace-nowrap px-3.5 font-sans-display text-[13px] sm:px-6 sm:text-sm"
                disabled={!AUTH_CTAS_LIVE}
                onClick={() => openDialog('sign-up')}
              >
                <span className="min-[400px]:hidden">
                  {t('getStartedShort')}
                </span>
                <span className="hidden min-[400px]:inline">
                  {t('getStarted')}
                </span>
              </Button>
            </>
          )}
          {appFirst && (
            <div className="flex items-center">
              <Button
                variant="landing-ghost"
                className="min-h-10 whitespace-nowrap px-1.5 font-sans-display"
                disabled={!AUTH_CTAS_LIVE}
                onClick={() => openDialog('sign-in')}
              >
                {t('signIn')}
              </Button>
              <div
                ref={badgeSlotRef}
                inert={!badgeShown}
                data-shown={badgeShown}
                className={cn(
                  'grid',
                  badgeShown
                    ? 'grid-cols-[1fr] opacity-100 transition-[grid-template-columns,opacity] duration-300 ease-out motion-reduce:transition-none'
                    : 'grid-cols-[0fr] opacity-0 transition-none'
                )}
              >
                <div
                  className={cn('min-w-0', !badgeShown && 'overflow-hidden')}
                >
                  <div className="flex pl-3 sm:pl-4">
                    <AppStoreBadge
                      placement="header"
                      className="h-10 max-w-none"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
