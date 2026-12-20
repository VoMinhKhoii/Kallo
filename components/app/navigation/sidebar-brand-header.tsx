'use client';

import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { KalloMark } from '@/components/brand/kallo-mark';
import { KalloWordmark } from '@/components/brand/kallo-wordmark';
import { cn } from '@/lib/core/ui/cn';
import styles from './sidebar/sidebar.module.css';
import { SidebarTooltip } from './sidebar-tooltip';

interface SidebarBrandHeaderProps {
  collapsed: boolean;
  pinnedCollapsed: boolean;
  onTogglePinned: () => void;
}

/**
 * Desktop sidebar header — brand + pin/unpin toggle. Expanded: wordmark left,
 * close toggle right. Collapsed: one button that IS the K mark and morphs
 * into the expand icon on hover/focus.
 */
export function SidebarBrandHeader({
  collapsed,
  pinnedCollapsed,
  onTogglePinned,
}: SidebarBrandHeaderProps) {
  const t = useTranslations('app.mainSidebar');
  const label = collapsed
    ? t('expandSidebar')
    : pinnedCollapsed
      ? t('keepSidebarOpen')
      : t('collapseSidebar');
  const PanelIcon = pinnedCollapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <div className="relative flex h-(--sb-band) shrink-0 items-center px-(--sb-pad)">
      <span
        aria-hidden={collapsed}
        className={cn(styles.label, styles.wordmark)}
      >
        <KalloWordmark className="h-(--sb-icon) w-auto max-w-none text-kallo-text" />
      </span>
      <SidebarTooltip enabled={collapsed} label={label}>
        <button
          type="button"
          onClick={onTogglePinned}
          aria-label={label}
          aria-expanded={!collapsed}
          aria-keyshortcuts="Meta+B Control+B"
          className={cn(
            styles.toggle,
            'group/toggle flex items-center justify-center text-kallo-text-muted transition-colors hover:bg-kallo-hover hover:text-kallo-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-kallo-accent'
          )}
        >
          <span
            aria-hidden="true"
            className="relative flex size-(--sb-icon) items-center justify-center"
          >
            <span
              className={cn(
                'flex size-full justify-center transition-opacity duration-100',
                collapsed ? 'delay-75' : 'opacity-0'
              )}
            >
              <KalloMark className="h-full w-auto text-kallo-text transition-opacity duration-150 group-hover/toggle:opacity-0 group-focus-visible/toggle:opacity-0" />
            </span>
            <PanelIcon
              className={cn(
                'absolute size-full transition-opacity duration-150',
                collapsed &&
                  'opacity-0 group-hover/toggle:opacity-100 group-focus-visible/toggle:opacity-100'
              )}
            />
          </span>
        </button>
      </SidebarTooltip>
    </div>
  );
}
