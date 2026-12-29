import type { MouseEventHandler, ReactNode } from 'react';
import { useNavIntent } from '@/hooks/navigation/route-prefetch';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/core/ui/cn';
import { SidebarTooltip } from '../sidebar-tooltip';
import styles from './sidebar.module.css';

export interface SidebarNavItem {
  id: string;
  label: string;
  href: string;
  icon: ReactNode;
}

interface SidebarNavLinkProps {
  item: SidebarNavItem;
  collapsed: boolean;
  isActive: boolean;
  /** A pending-attention dot (e.g. unaccepted meal-share invites). */
  showBadge?: boolean;
  /** Opens something in place instead of navigating (the settings dialog). */
  onClick?: MouseEventHandler<HTMLAnchorElement>;
}

export function SidebarNavLink({
  item,
  collapsed,
  isActive,
  showBadge = false,
  onClick,
}: SidebarNavLinkProps) {
  const intent = useNavIntent(item.href);
  return (
    <SidebarTooltip enabled={collapsed} label={item.label}>
      <Link
        href={item.href}
        {...(onClick ? { onClick } : intent)}
        aria-current={isActive ? 'page' : undefined}
        aria-label={collapsed ? item.label : undefined}
        className={cn(
          styles.row,
          'relative flex items-center overflow-hidden transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-kallo-accent',
          isActive
            ? 'bg-kallo-hover text-kallo-text'
            : 'text-kallo-text-muted hover:bg-kallo-hover hover:text-kallo-text'
        )}
      >
        <span className="flex size-(--sb-icon) shrink-0 items-center justify-center">
          {item.icon}
        </span>
        <span
          className={cn(
            styles.label,
            'truncate font-sans-display text-[13px] tracking-tight',
            isActive ? 'font-semibold' : 'font-medium',
            showBadge && 'mr-(--sb-row)'
          )}
        >
          {item.label}
        </span>
        {showBadge && (
          <span
            aria-hidden="true"
            className={cn(
              styles.badge,
              'size-2 rounded-full bg-kallo-accent',
              collapsed && 'ring-2 ring-sidebar'
            )}
          />
        )}
      </Link>
    </SidebarTooltip>
  );
}
