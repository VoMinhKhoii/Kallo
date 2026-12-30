'use client';

import {
  AppleFilled,
  type FilledIcon,
  HouseFilled,
  PencilLineFilled,
  UsersFilled,
} from '@kallo/icons';
import { Apple, House, type LucideIcon, PencilLine, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useNavBadgeCounts } from '@/hooks/ui/use-nav-badges';
import { usePathname } from '@/i18n/navigation';
import { isActiveRoute, isFullScreenRoute, type NavItemId } from '../nav-items';
import { MobileAddSheet } from './mobile-add-sheet';
import { MobileTabLink } from './mobile-tab-link';

interface TabConfig {
  id: NavItemId;
  href: string;
  labelKey: 'today' | 'log' | 'nutrition' | 'circle';
  icon: LucideIcon;
  activeIcon: FilledIcon;
}

/** Flutter's `PillNavBar` tabs, glyphs and order: Today, Log, (+), Nutrition,
 *  Circle. Activity lives on the header heart; Settings and Admin in the
 *  account sheet behind the header avatar. */
const LEADING_TABS: readonly TabConfig[] = [
  {
    id: 'dashboard',
    href: '/dashboard',
    labelKey: 'today',
    icon: House,
    activeIcon: HouseFilled,
  },
  {
    id: 'logging',
    href: '/logging',
    labelKey: 'log',
    icon: PencilLine,
    activeIcon: PencilLineFilled,
  },
];
const TRAILING_TABS: readonly TabConfig[] = [
  {
    id: 'nutrition',
    href: '/nutrition',
    labelKey: 'nutrition',
    icon: Apple,
    activeIcon: AppleFilled,
  },
  {
    id: 'groups',
    href: '/circle',
    labelKey: 'circle',
    icon: Users,
    activeIcon: UsersFilled,
  },
];

export function MobileTabBar() {
  const t = useTranslations('app.tabBar');
  const tNav = useTranslations('app.mainSidebar');
  const pathname = usePathname();
  const badgeCounts = useNavBadgeCounts();
  const renderTab = (tab: TabConfig) => {
    const active = isActiveRoute(pathname, tab.href);
    return (
      <MobileTabLink
        key={tab.id}
        href={tab.href}
        icon={active ? tab.activeIcon : tab.icon}
        label={t(tab.labelKey)}
        active={active}
        badged={(badgeCounts[tab.id] ?? 0) > 0}
      />
    );
  };

  // A full-screen page (the logging feed) has a back chevron instead.
  if (isFullScreenRoute(pathname)) return null;

  return (
    <nav
      aria-label={tNav('navigationLabel')}
      data-mobile-tab-bar=""
      className="typing:hidden shrink-0 px-2 pt-1.5 pb-[max(env(safe-area-inset-bottom),0.5rem)] md:hidden"
    >
      <ul className="flex h-16 items-center rounded-full bg-card in-[.aurora]:bg-popover/80 px-3 shadow-nav in-[.aurora]:backdrop-blur-xl dark:bg-popover dark:ring-1 dark:ring-white/[0.06]">
        {LEADING_TABS.map(renderTab)}
        <li className="flex h-full w-16 shrink-0 items-center justify-center">
          <MobileAddSheet />
        </li>
        {TRAILING_TABS.map(renderTab)}
      </ul>
    </nav>
  );
}
