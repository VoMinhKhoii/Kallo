'use client';

import { Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { CardDisclosureButton } from '@/components/logging/feed/card-disclosure-button';
import { CheatMealActions } from '@/components/logging/feed/cheat/cheat-meal-actions';
import {
  formatCaloriesOrNA,
  formatMacroOrNA,
} from '@/components/logging/feed/format-inline-nutrition';
import { TurnHeader } from '@/components/logging/feed/turn/turn-header';
import { ConfirmDialog } from '@/components/shared/confirm-dialog/confirm-dialog';
import type { PersistedMeal } from '@/lib/actions/meals/types';
import { formatTime } from '@/lib/core/date/format-time';
import { activeAnchorLabel } from '@/lib/domain/cheat/slider-nutrition';
import { MealCardContextMenu } from '../meal-edit/meal-card-context-menu';

interface CheatMealCardProps {
  meal: PersistedMeal;
  /** Remove this meal (deferred delete with undo handled by the feed). */
  onDelete?: () => void;
}

export function CheatMealCard({ meal, onDelete }: CheatMealCardProps) {
  const t = useTranslations('logging.cheatMealCard');
  const saved = useTranslations('logging.persistedMealCard');
  const common = useTranslations('common');
  const [removing, setRemoving] = useState(false);
  const menuItems = onDelete
    ? [
        {
          label: saved('remove'),
          icon: Trash2,
          danger: true,
          onSelect: () => setRemoving(true),
        },
      ]
    : [];
  const locale = useLocale();
  const [isCollapsed, setIsCollapsed] = useState(true);

  const timeLabel = formatTime(meal.loggedAt, locale);

  const calories = formatCaloriesOrNA(meal.nutrition.caloriesKcal);
  // Cheat calories are an estimate the user placed themselves — flag it with ≈
  // (precise meals keep the unprefixed shared formatter untouched).
  const caloriesApprox =
    meal.nutrition.caloriesKcal == null ? calories : `≈ ${calories}`;
  const protein = formatMacroOrNA(meal.nutrition.proteinG);
  const carbs = formatMacroOrNA(meal.nutrition.carbohydrateG);
  const fat = formatMacroOrNA(meal.nutrition.fatG);

  const persisted = meal.cheatSliders;

  return (
    <motion.article
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, height: 0 }}
      className="relative [overflow-wrap:anywhere]"
    >
      <TurnHeader timeLabel={timeLabel} message={meal.rawInput} />

      <MealCardContextMenu items={menuItems}>
        <div className="rounded-2xl border border-kallo-border/60 bg-card p-4 font-sans-display shadow-sm transition-shadow hover:shadow-md sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-kallo-text text-sm leading-relaxed">
                {meal.rawInput}
              </p>
              <p className="text-kallo-text-muted text-xs leading-relaxed">
                {t('badge')}
                {meal.alcoholG != null &&
                  meal.alcoholG > 0 &&
                  ` · ${t('alcoholShort')} ${formatMacroOrNA(meal.alcoholG)}`}
              </p>
            </div>
            {persisted && persisted.spec.sliders.length > 0 && (
              <CardDisclosureButton
                label={t('toggleDetails')}
                isExpanded={!isCollapsed}
                onToggle={() => setIsCollapsed((prev) => !prev)}
              />
            )}
          </div>
          <AnimatePresence initial={false}>
            {!isCollapsed && persisted && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2, ease: 'easeInOut' }}
                className="overflow-hidden"
              >
                <dl className="my-3 space-y-2 border-kallo-border/50 border-y py-3">
                  {persisted.spec.sliders.map((slider) => (
                    <div
                      key={slider.key}
                      className="grid grid-cols-2 gap-3 text-[13px]"
                    >
                      <dt className="text-kallo-text">{slider.label}</dt>
                      <dd className="text-right text-kallo-text-muted">
                        {activeAnchorLabel(
                          slider,
                          persisted.levels[slider.key] ?? slider.defaultLevel
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              </motion.div>
            )}
          </AnimatePresence>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 tabular-nums">
            <span className="text-[11px] text-kallo-text-muted">
              P: {protein} C: {carbs} F: {fat}
            </span>
            <span className="ml-auto font-bold text-kallo-text text-sm">
              {caloriesApprox}
            </span>
          </div>
        </div>
      </MealCardContextMenu>
      <CheatMealActions meal={meal} menuItems={menuItems} />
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
    </motion.article>
  );
}
