'use client';

import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { CheatMealActions } from '@/components/logging/feed/cheat/cheat-meal-actions';
import { formatMacroOrNA } from '@/components/logging/feed/format-inline-nutrition';
import { TurnHeader } from '@/components/logging/feed/turn/turn-header';
import { useRegional } from '@/hooks/regional/use-regional';
import type { PersistedMeal } from '@/lib/actions/meals/types';
import { formatTime } from '@/lib/core/regional/regional';
import { activeAnchorLabel } from '@/lib/domain/cheat/slider-nutrition';
import { SavedMealSurface } from '../persisted/saved-meal-surface';

interface CheatMealCardProps {
  meal: PersistedMeal;
  /** Remove this meal (deferred delete with undo handled by the feed). */
  onDelete?: () => void;
}

export function CheatMealCard({ meal, onDelete }: CheatMealCardProps) {
  const t = useTranslations('logging.cheatMealCard');
  const regional = useRegional();
  const persisted = meal.cheatSliders;
  const rows: { key: string; label: string; value: string }[] = persisted
    ? persisted.spec.sliders.map((slider) => ({
        key: slider.key,
        label: slider.label,
        value: activeAnchorLabel(
          slider,
          persisted.levels[slider.key] ?? slider.defaultLevel
        ),
      }))
    : [];
  if (meal.alcoholG != null && meal.alcoholG > 0)
    rows.push({
      key: 'alcohol',
      label: t('alcohol'),
      value: formatMacroOrNA(meal.alcoholG),
    });

  return (
    <motion.article
      aria-label={t('badge')}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, height: 0 }}
      className="relative [overflow-wrap:anywhere]"
    >
      <TurnHeader
        timeLabel={formatTime(regional, meal.loggedAt)}
        message={meal.rawInput}
      />
      <SavedMealSurface
        meal={meal}
        onDelete={onDelete}
        renderActions={(menuItems) => (
          <CheatMealActions meal={meal} menuItems={menuItems} />
        )}
        toggleLabel={t('toggleDetails')}
        details={
          rows.length > 0 ? (
            <dl>
              {rows.map(({ key, label, value }) => (
                <div
                  key={key}
                  className="grid grid-cols-2 items-baseline gap-3 py-1"
                >
                  <dt>{label}</dt>
                  <dd className="text-right text-kallo-text-muted text-sm">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          ) : null
        }
      />
    </motion.article>
  );
}
