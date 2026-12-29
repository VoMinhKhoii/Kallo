'use client';

import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { DishNutritionRow } from '@/components/logging/feed/meal-card/dish-nutrition-row';
import type { MealItem } from '@/lib/core/types/meal';

interface MealEntryItemProps {
  item: MealItem;
  index: number;
  /**
   * Opens the meal edit dialog on this dish — the row is a button while the
   * meal is unsaved. Omitted on a saved card, where the row is plain text.
   */
  onOpen?: () => void;
}

export function MealEntryItem({ item, index, onOpen }: MealEntryItemProps) {
  const t = useTranslations('logging.mealEdit');

  const row = <DishNutritionRow name={item.name} {...item.macros} />;
  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.05 }}
    >
      {onOpen ? (
        // The wash bleeds past the row so the name and macros keep their
        // column — the row moves nothing when it lights up.
        <button
          type="button"
          onClick={onOpen}
          aria-label={t('editDish', { name: item.name })}
          className="-mx-2.5 block min-h-10 w-[calc(100%+1.25rem)] rounded-lg px-2.5 text-left transition-colors hover:bg-kallo-hover/40"
        >
          {row}
        </button>
      ) : (
        row
      )}
    </motion.div>
  );
}
