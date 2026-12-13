'use client';

import { Pizza, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { CheatMealActions } from '@/components/logging/feed/cheat/cheat-meal-actions';
import { formatMacroOrNA } from '@/components/logging/feed/format-inline-nutrition';
import { TurnHeader } from '@/components/logging/feed/turn/turn-header';
import { ConfirmDialog } from '@/components/shared/confirm-dialog/confirm-dialog';
import type { PersistedMeal } from '@/lib/actions/meals/types';
import { formatTime } from '@/lib/core/date/format-time';
import { activeAnchorLabel } from '@/lib/domain/cheat/slider-nutrition';
import { SavedMealSurface } from '../persisted/saved-meal-surface';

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
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, height: 0 }}
      className="relative [overflow-wrap:anywhere]"
    >
      <TurnHeader
        timeLabel={formatTime(meal.loggedAt, locale)}
        message={meal.rawInput}
      >
        <span className="inline-flex items-center gap-1">
          <Pizza aria-hidden="true" className="size-4" strokeWidth={1.5} />
          {t('badge')}
        </span>
      </TurnHeader>
      <SavedMealSurface
        meal={meal}
        menuItems={menuItems}
        toggleLabel={t('toggleDetails')}
        details={
          rows.length > 0 ? (
            <dl className="mt-3">
              {rows.map(({ key, label, value }) => (
                <div key={key} className="grid grid-cols-2 gap-3 py-1">
                  <dt>{label}</dt>
                  <dd className="text-right text-kallo-text-muted text-sm leading-tight">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          ) : null
        }
      />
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
