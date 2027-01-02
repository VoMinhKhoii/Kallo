'use client';

import { useTranslations } from 'next-intl';
import type * as React from 'react';
import { useState } from 'react';
import { useNavBadgeCounts } from '@/hooks/ui/use-nav-badges';
import { useSidebarState } from '@/hooks/ui/use-sidebar-state';
import { usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/core/ui/cn';
import { isActiveRoute, NAV_ITEMS } from './nav-items';
import { OnboardingNudge } from './onboarding-nudge';
import { SidebarBrandHeader } from './sidebar-brand-header';
import { SidebarNavLink } from './sidebar/sidebar-nav-link';
import { UserMenu, type UserMenuUser } from './user-menu';
import styles from './sidebar/sidebar.module.css';

export interface DesktopSidebarProps {
  user: UserMenuUser;
  onboardingIncomplete?: boolean;
  onboardingStep?: number;
  onResumeOnboarding?: () => void;
  isOnboardingMinimized?: boolean;
  onMinimizeOnboarding?: () => Promise<void> | void;
  onRestoreOnboarding?: () => Promise<void> | void;
  initialState?: 'closed' | 'open';
  initialExpandMode?: 'click' | 'hover';
}

export function DesktopSidebar({
  user,
  onboardingIncomplete = false,
  onboardingStep = 0,
  onResumeOnboarding,
  isOnboardingMinimized = false,
  onMinimizeOnboarding,
  onRestoreOnboarding,
  initialState,
  initialExpandMode,
}: DesktopSidebarProps) {
  const pathname = usePathname();
  const t = useTranslations('app.mainSidebar');
  const badgeCounts = useNavBadgeCounts();
  const {
    pinnedCollapsed,
    effectiveCollapsed: collapsed,
    expandMode,
    setExpandMode,
    togglePinned,
    onPointerEnter,
    onPointerLeave,
    onFocusEnter,
    onFocusLeave,
  } = useSidebarState({ initialState, initialExpandMode });
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const handleAsideClick = (event: React.MouseEvent<HTMLElement>) => {
    if (expandMode !== 'click' || !pinnedCollapsed) return;
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (
      target.closest(
        'a, button, [role="menu"], [role="menuitem"], input, select, textarea'
      )
    ) {
      return;
    }
    togglePinned();
  };

  // Avatar dropdown opens in a portal, so the cursor moving onto it fires
  // pointerleave on the aside and collapses the peek mid-click. Suppress
  // pointer-leave while the menu is open.
  const handlePointerLeave = () => {
    if (userMenuOpen) return;
    onPointerLeave();
  };

  const handleFocusEnter = (event: React.FocusEvent<HTMLElement>) => {
    const previousTarget = event.relatedTarget;
    if (
      previousTarget instanceof Node &&
      event.currentTarget.contains(previousTarget)
    ) {
      return;
    }
    onFocusEnter();
  };

  const handleFocusLeave = (event: React.FocusEvent<HTMLElement>) => {
    if (userMenuOpen) return;
    const nextTarget = event.relatedTarget;
    if (
      nextTarget instanceof Node &&
      event.currentTarget.contains(nextTarget)
    ) {
      return;
    }
    onFocusLeave();
  };

  const navItems = NAV_ITEMS.map((item) => {
    const isActive = isActiveRoute(pathname, item.href);
    const Icon = isActive ? item.activeIcon : item.icon;
    return {
      isActive,
      id: item.id,
      label: t(item.labelKey),
      href: item.href,
      icon: <Icon className="size-full" />,
      showBadge: (badgeCounts[item.id] ?? 0) > 0,
    };
  });

  return (
    <aside
      aria-label={t('navigationLabel')}
      data-app-sidebar=""
      data-collapsed={collapsed ? 'true' : 'false'}
      onPointerLeave={collapsed ? undefined : handlePointerLeave}
      onBlurCapture={handleFocusLeave}
      onClick={handleAsideClick}
      className={cn(
        styles.rail,
        'sticky top-3 flex h-full shrink-0 flex-col rounded-xl border border-kallo-border/60 in-[.aurora]:border-sidebar-border bg-sidebar shadow-kallo-text/[0.03] shadow-sm in-[.aurora]:backdrop-blur-xl',
        pinnedCollapsed && collapsed && 'cursor-pointer'
      )}
    >
      <SidebarBrandHeader
        collapsed={collapsed}
        pinnedCollapsed={pinnedCollapsed}
        onTogglePinned={togglePinned}
      />

      <div
        onPointerEnter={onPointerEnter}
        onPointerLeave={collapsed ? handlePointerLeave : undefined}
        onFocusCapture={handleFocusEnter}
        className="flex min-h-0 flex-1 flex-col"
      >
        <nav className="min-h-0 flex-1 overflow-y-auto overflow-x-clip overscroll-contain px-(--sb-pad) pb-(--sb-pad)">
          <div className="relative flex h-(--sb-icon) items-center overflow-hidden px-(--sb-inset)">
            <span
              className={cn(
                styles.label,
                'font-medium font-sans-display text-eyebrow desk:text-xs text-kallo-text-muted uppercase tracking-[0.06em]'
              )}
            >
              {t('sectionLabel')}
            </span>
            <span
              aria-hidden="true"
              className={cn(
                'absolute inset-x-1 h-px bg-kallo-border/60 transition-opacity duration-150',
                !collapsed && 'opacity-0'
              )}
            />
          </div>
          <ul>
            {navItems.map((item) => (
              <li key={item.id}>
                <SidebarNavLink
                  item={item}
                  collapsed={collapsed}
                  isActive={item.isActive}
                  showBadge={item.showBadge}
                />
              </li>
            ))}
          </ul>
        </nav>
        <div className="shrink-0 border-kallo-border/40 border-t bg-card/40 p-(--sb-pad)">
          {onboardingIncomplete && onResumeOnboarding && !collapsed && (
            <div className="mb-2.5">
              <OnboardingNudge
                step={onboardingStep}
                onResume={onResumeOnboarding}
                isMinimized={isOnboardingMinimized}
                onMinimize={onMinimizeOnboarding ?? (() => {})}
                onRestore={onRestoreOnboarding ?? (() => {})}
              />
            </div>
          )}
          <UserMenu
            user={user}
            collapsed={collapsed}
            showOnboardingDot={collapsed && onboardingIncomplete}
            open={userMenuOpen}
            onOpenChange={setUserMenuOpen}
            expandMode={expandMode}
            onExpandModeChange={setExpandMode}
          />
        </div>
      </div>
    </aside>
  );
}
