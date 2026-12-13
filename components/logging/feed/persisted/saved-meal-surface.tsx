'use client';

import { AnimatePresence, motion } from 'motion/react';
import { type ReactNode, useState } from 'react';
import type { PersistedMeal } from '@/lib/actions/meals/types';
import { capitalizeFirst } from '@/lib/core/text/capitalize';
import { cn } from '@/lib/core/ui/cn';
import { CardDisclosureButton } from '../card-disclosure-button';
import { MealCardContextMenu } from '../meal-edit/meal-card-context-menu';
import type { MealCardMenuItem } from '../meal-edit/meal-card-menu-button';
import { MealLegend } from './meal-legend';

interface SavedMealSurfaceProps {
  meal: PersistedMeal;
  menuItems: MealCardMenuItem[];
  toggleLabel: string;
  details: ReactNode;
  children?: ReactNode;
}

export function SavedMealSurface({
  meal,
  menuItems,
  toggleLabel,
  details,
  children,
}: SavedMealSurfaceProps) {
  const [expanded, setExpanded] = useState(false);
  const isCheat = meal.entryMode === 'cheat';
  return (
    <MealCardContextMenu items={menuItems}>
      <div
        className={cn(
          'rounded-[22px] bg-card px-4 py-3 font-sans-display text-base text-kallo-text leading-[1.45] [overflow-wrap:anywhere]',
          isCheat && 'inset-ring inset-ring-kallo-accent/58'
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <p className="line-clamp-4 min-w-0">
            {capitalizeFirst(meal.rawInput)}
          </p>
          {details && (
            <CardDisclosureButton
              className="text-kallo-text-muted [&_svg]:size-[18px] [&_svg]:stroke-[1.5]"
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
              {details}
            </motion.div>
          )}
        </AnimatePresence>
        <MealLegend nutrition={meal.nutrition} approximate={isCheat} />
        {children}
      </div>
    </MealCardContextMenu>
  );
}
