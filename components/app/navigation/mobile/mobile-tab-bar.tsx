'use client';

import { Apple, House, PencilLine, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useNavBadgeCounts } from '@/hooks/ui/use-nav-badges';
import { usePathname } from '@/i18n/navigation';
import {
  isActiveRoute,
  isFullScreenRoute,
  type NavItemConfig,
} from '../nav-items';
import { MobileAddMenu } from './mobile-add-menu';
import { HouseFilled, PencilLineFilled, UsersFilled } from './mobile-tab-icons';
import { MobileTabLink } from './mobile-tab-link';
import { mobileTabFrame, MobileTabRail } from './mobile-tab-rail';

type Tab = NavItemConfig & { filled: NavItemConfig['icon'] };

const tabs = [
  {
    id: 'dashboard',
    href: '/dashboard',
    labelKey: 'today',
    icon: House,
    filled: HouseFilled,
  },
  {
    id: 'logging',
    href: '/logging',
    labelKey: 'log',
    icon: PencilLine,
    filled: PencilLineFilled,
  },
  null,
  {
    id: 'nutrition',
    href: '/nutrition',
    labelKey: 'nutrition',
    icon: Apple,
    filled: Apple,
  },
  {
    id: 'groups',
    href: '/circle',
    labelKey: 'circle',
    icon: Users,
    filled: UsersFilled,
  },
] as const satisfies readonly [Tab, Tab, null, Tab, Tab];

export function MobileTabBar() {
  const t = useTranslations('app.tabBar');
  const tNav = useTranslations('app.mainSidebar');
  const pathname = usePathname();
  const badgeCounts = useNavBadgeCounts();
  if (isFullScreenRoute(pathname)) return null;

  const current = tabs.findIndex(
    (tab) => tab && isActiveRoute(pathname, tab.href)
  );
  return (
    <nav
      aria-label={tNav('navigationLabel')}
      data-mobile-tab-bar=""
      className={`${mobileTabFrame} before:pointer-events-none before:fixed before:inset-0 before:bg-kallo-ink-fixed/15 before:opacity-0 has-aria-expanded:before:opacity-100 motion-safe:before:transition-opacity dark:before:bg-black/35 typing:hidden`}
    >
      <MobileTabRail current={current}>
        {tabs.map((tab, index) =>
          tab ? (
            <MobileTabLink
              key={tab.id}
              href={tab.href}
              icon={index === current ? tab.filled : tab.icon}
              label={t(tab.labelKey)}
              active={index === current}
              badged={(badgeCounts[tab.id] ?? 0) > 0}
            />
          ) : (
            <MobileAddMenu key="add" />
          )
        )}
      </MobileTabRail>
    </nav>
  );
}
