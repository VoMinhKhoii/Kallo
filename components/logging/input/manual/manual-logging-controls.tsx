'use client';

import { Plus, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type RefObject, useEffect, useRef } from 'react';
import { IngredientCombobox } from '@/components/logging/input/manual/ingredient-combobox';
import { ManualMealTotals } from '@/components/logging/input/manual/manual-meal-totals';
import { cn } from '@/lib/core/ui/cn';
import {
  formatKcal,
  ingredientName,
  isManualMealFull,
  MANUAL_MEAL_MAX_ITEMS,
  MANUAL_NAME_MAX,
  type ManualMealRow,
  manualMealTitle,
  rowIsComplete,
  rowLabel,
  rowMacros,
  totalsForRows,
} from '@/lib/domain/logging/manual-logging';

interface ManualLoggingControlsProps {
  disabled?: boolean;
  /** The meal's optional name; blank titles it by its rows. */
  name: string;
  onNameChange: (name: string) => void;
  rows: ManualMealRow[];
  onRowChange: (id: string, patch: Partial<Omit<ManualMealRow, 'id'>>) => void;
  onRowAdd: (afterId?: string) => string;
  onRowRemove: (id: string) => void;
  firstSearchRef?: RefObject<HTMLInputElement | null>;
}

/** Manual mode's ingredient rows on a wide screen: the meal's optional name, a
 *  searchable food picker plus grams per row, and the macro ring underneath.
 *  Row state is owned by the composer. (Phones open the stacked sheets.) */
export function ManualLoggingControls({
  disabled,
  name,
  onNameChange,
  rows,
  onRowChange,
  onRowAdd,
  onRowRemove,
  firstSearchRef,
}: ManualLoggingControlsProps) {
  const t = useTranslations('logging');
  const searchRefs = useRef(new Map<string, HTMLInputElement | null>());
  const pendingFocus = useRef<string | null>(null);

  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    pendingFocus.current = null;
    searchRefs.current.get(target)?.focus();
  });

  const totals = totalsForRows(rows);
  const hasTotals = totals.caloriesKcal != null;
  // The save takes at most this many foods; past it, "Add food" says why.
  const full = isManualMealFull(rows.length);

  const titled = rows.filter(rowIsComplete).map(rowLabel);
  return (
    <div className="flex flex-col gap-3">
      <label className="flex items-center gap-3 px-1">
        <span className="shrink-0 font-sans-display text-kallo-text-muted text-sm">
          {t('manualLogging.mealName')}
        </span>
        <input
          value={name}
          maxLength={MANUAL_NAME_MAX}
          disabled={disabled}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder={
            titled.length
              ? manualMealTitle(undefined, titled)
              : t('manualLogging.mealNameEmpty')
          }
          className="min-w-0 flex-1 truncate rounded-xl border border-kallo-border/50 bg-kallo-hover/10 px-3 py-2 font-sans-display text-kallo-text text-sm desk:text-base transition-colors placeholder:text-kallo-text-muted/60 focus:border-kallo-accent/50 focus:outline-none disabled:opacity-50"
        />
      </label>
      <div className="flex flex-col gap-1.5">
        {/* "Add food" sits ABOVE the rows; new rows are prepended so the list
            grows upward toward this button. */}
        <button
          type="button"
          disabled={disabled || full}
          onClick={() => {
            pendingFocus.current = onRowAdd();
          }}
          className="flex items-center gap-1.5 px-1 py-1 font-sans-display text-kallo-text-muted/60 text-sm transition-colors hover:text-kallo-text-muted focus-visible:outline-none disabled:opacity-40"
        >
          <Plus className="size-icon-small" />
          {full
            ? t('manualLogging.mealFull', { count: MANUAL_MEAL_MAX_ITEMS })
            : t('manualLogging.addItem')}
        </button>

        {rows.map((row, idx) => {
          const macros = rowMacros(row);
          return (
            <div key={row.id} className="flex items-start gap-2">
              <IngredientCombobox
                rowId={row.id}
                query={row.query}
                ingredient={row.ingredient}
                disabled={disabled}
                autoFocus={idx === 0}
                onQueryChange={(text) =>
                  onRowChange(row.id, { query: text, ingredient: null })
                }
                onSelect={(ingredient) =>
                  onRowChange(row.id, {
                    ingredient,
                    // Keep the user's typed text; only borrow the DB name when
                    // they picked a recent without typing anything.
                    query: row.query.trim() || ingredientName(ingredient),
                  })
                }
                inputRef={(el) => {
                  searchRefs.current.set(row.id, el);
                  if (idx === 0 && firstSearchRef) firstSearchRef.current = el;
                }}
              />
              <div className="relative w-[92px] shrink-0">
                <input
                  type="text"
                  inputMode="decimal"
                  value={row.grams}
                  onChange={(e) =>
                    onRowChange(row.id, { grams: e.target.value })
                  }
                  placeholder={t('manualLogging.gramsPlaceholder')}
                  aria-label={t('manualLogging.gramsLabel')}
                  disabled={disabled}
                  className="w-full rounded-xl border border-kallo-border/50 bg-kallo-hover/10 py-2 pr-7 pl-3 font-sans-display text-kallo-text text-sm desk:text-base tabular-nums transition-colors placeholder:text-kallo-text-muted/40 focus:border-kallo-accent/50 focus:outline-none disabled:opacity-50"
                />
                <span
                  aria-hidden
                  className="absolute top-1/2 right-3 -translate-y-1/2 font-sans-display text-kallo-text-muted/50 text-xs desk:text-sm"
                >
                  {t('manualLogging.gramsUnit')}
                </span>
              </div>
              <span className="w-14 desk:w-18 shrink-0 text-right font-sans-display text-kallo-text-muted text-xs desk:text-sm tabular-nums">
                {macros
                  ? t('manualLogging.rowKcal', {
                      kcal: formatKcal(macros.caloriesKcal),
                    })
                  : ''}
              </span>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onRowRemove(row.id)}
                className={cn(
                  'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-kallo-text-muted/40 transition-colors',
                  'hover:bg-kallo-hover/30 hover:text-kallo-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-kallo-accent/40',
                  rows.length <= 1 && 'invisible'
                )}
                aria-label={t('manualLogging.removeItem')}
              >
                <X className="size-icon-small" />
              </button>
            </div>
          );
        })}
      </div>

      {hasTotals && (
        <div className="border-kallo-border/30 border-t px-1 pt-3">
          <ManualMealTotals totals={totals} compact />
        </div>
      )}
    </div>
  );
}
