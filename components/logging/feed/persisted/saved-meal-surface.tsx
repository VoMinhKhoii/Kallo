'use client';

import { Pencil, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { type ReactNode, useState } from 'react';
import { MealLegend } from '@/components/logging/feed/meal-card/meal-legend';
import { ConfirmDialog } from '@/components/shared/confirm-dialog/confirm-dialog';
import type { PersistedMeal } from '@/lib/actions/meals/types';
import { capitalizeFirst } from '@/lib/core/text/capitalize';
import { cn } from '@/lib/core/ui/cn';
import { CardDisclosureButton } from '../card-disclosure-button';
import { MealCardContextMenu } from '../meal-edit/meal-card-context-menu';
import type { MealCardMenuItem } from '../meal-edit/meal-card-menu-button';

interface SavedMealSurfaceProps {
  meal: PersistedMeal;
  onEdit?: () => void;
  onDelete?: () => void;
  renderActions: (items: MealCardMenuItem[]) => ReactNode;
  toggleLabel: string;
  details: ReactNode;
  children?: ReactNode;
}

export function SavedMealSurface({
  meal,
  onEdit,
  onDelete,
  renderActions,
  toggleLabel,
  details,
  children,
}: SavedMealSurfaceProps) {
  const [expanded, setExpanded] = useState(false);
  const [removing, setRemoving] = useState(false);
  const saved = useTranslations('logging.persistedMealCard');
  const logging = useTranslations('logging');
  const common = useTranslations('common');
  const menuItems: MealCardMenuItem[] = [];
  if (onEdit)
    menuItems.push({ label: logging('edit'), icon: Pencil, onSelect: onEdit });
  if (onDelete)
    menuItems.push({
      label: saved('remove'),
      icon: Trash2,
      danger: true,
      onSelect: () => setRemoving(true),
    });
  const isCheat = meal.entryMode === 'cheat';
  return (
    <>
      <MealCardContextMenu items={menuItems}>
        <div
          className={cn(
            'relative isolate rounded-[22px] bg-card p-4 font-sans-display text-base text-kallo-text leading-[1.45] [overflow-wrap:anywhere]',
            isCheat
              ? 'inset-ring inset-ring-kallo-accent/58'
              : 'shadow-xs ring-1 ring-kallo-border/60'
          )}
        >
          <div className={cn(details && 'min-h-6 pr-9')}>
            <p className="line-clamp-4 min-w-0">
              {capitalizeFirst(meal.rawInput)}
            </p>
            {details && (
              <CardDisclosureButton
                label={toggleLabel}
                isExpanded={expanded}
                onToggle={() => setExpanded((open) => !open)}
              />
            )}
          </div>
          <AnimatePresence initial={false}>
            {expanded && details && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
                className="overflow-hidden"
              >
                <div className="mt-3 border-kallo-border/50 border-t pt-3">
                  {details}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          <MealLegend nutrition={meal.nutrition} approximate={isCheat} />
          {children && (
            <div className="relative z-20 mt-3 border-kallo-border/40 border-t pt-3">
              {children}
            </div>
          )}
        </div>
      </MealCardContextMenu>
      {renderActions(menuItems)}
      {onDelete && (
        <ConfirmDialog
          open={removing}
          onOpenChange={setRemoving}
          title={saved('removeConfirmTitle')}
          description={saved('removeConfirmDescription')}
          confirmLabel={saved('remove')}
          cancelLabel={common('cancel')}
          tone="destructive"
          onConfirm={onDelete}
        />
      )}
    </>
  );
}
