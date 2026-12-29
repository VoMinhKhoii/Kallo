'use client';

import { useTranslations } from 'next-intl';
import {
  ManualSubtitleLine,
  useStateWord,
} from '@/components/logging/input/manual/manual-food-row';
import { InlineRetry } from '@/components/shared/inline-retry/inline-retry';
import type { useIngredientSearch } from '@/hooks/meals/queries/use-ingredient-search';
import { cn } from '@/lib/core/ui/cn';
import { searchSubtitle } from '@/lib/domain/logging/manual-display';
import {
  formatKcal,
  ingredientName,
  type IngredientSearchResult,
} from '@/lib/domain/logging/manual-logging';

interface IngredientSearchPanelProps {
  listboxId: string;
  rowId: string;
  search: ReturnType<typeof useIngredientSearch>;
  results: IngredientSearchResult[];
  highlighted: number;
  onHighlight: (index: number) => void;
  onPick: (result: IngredientSearchResult) => void;
  onRetry: () => void;
  onEscape: () => void;
}

export function IngredientSearchPanel({
  listboxId,
  rowId,
  search,
  results,
  highlighted,
  onHighlight,
  onPick,
  onRetry,
  onEscape,
}: IngredientSearchPanelProps) {
  const t = useTranslations('logging');
  const stateWord = useStateWord();
  const { shownQuery, isFetching, isError, isAnswered, isForEarlierQuery } =
    search;

  return (
    <div
      className="absolute right-0 bottom-full left-0 z-20 mb-1 flex max-h-96 flex-col overflow-hidden rounded-2xl border border-kallo-border/50 bg-card py-1 shadow-[0_8px_30px_color-mix(in_srgb,var(--color-kallo-accent)_12%,transparent)]"
      onMouseDown={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onEscape();
      }}
    >
      <div
        id={listboxId}
        role="listbox"
        aria-label={t('manualLogging.searchPlaceholder')}
        className="min-h-0 overflow-y-auto"
      >
        {results.length > 0 && (
          <div
            aria-hidden
            className="flex items-baseline justify-between gap-3 px-4 pt-2 pb-1 font-sans-display text-[14px] text-kallo-text-muted"
          >
            <span className="truncate">
              {shownQuery
                ? t('manualLogging.resultsFor', { query: shownQuery })
                : t('manualLogging.recent')}
            </span>
            <span className="shrink-0">{t('manualLogging.per100g')}</span>
          </div>
        )}
        {results.map((result, idx) => (
          <div
            key={result.id}
            id={`${listboxId}-${rowId}-${result.id}`}
            role="option"
            aria-selected={idx === highlighted}
            aria-disabled={isForEarlierQuery || undefined}
            onMouseDown={() => onPick(result)}
            onMouseEnter={() => onHighlight(idx)}
            className={cn(
              'flex cursor-pointer items-center gap-5 px-4 py-2.5 font-sans-display',
              idx > 0 && 'border-kallo-border/60 border-t',
              idx === highlighted && 'bg-kallo-hover/40',
              isForEarlierQuery && 'cursor-default opacity-60'
            )}
          >
            <div className="min-w-0 flex-1">
              <div className="line-clamp-2 text-[15px] text-kallo-text leading-[1.3]">
                {ingredientName(result)}
              </div>
              <ManualSubtitleLine
                subtitle={searchSubtitle(result, stateWord)}
              />
            </div>
            <span className="shrink-0 whitespace-nowrap text-[15px] text-kallo-text tabular-nums">
              {formatKcal(result.per100g.caloriesKcal)}{' '}
              <span className="text-[13px] text-kallo-text-muted">kcal</span>
            </span>
          </div>
        ))}
        {results.length === 0 && !isError && (
          <div className="px-3 py-2 font-sans-display text-kallo-text-muted/70 text-sm">
            {isFetching || !isAnswered
              ? t('manualLogging.searching')
              : t('manualLogging.noResults')}
          </div>
        )}
      </div>
      {isError && (
        <InlineRetry
          message={
            shownQuery
              ? t('manualLogging.searchError')
              : t('manualLogging.recentsError')
          }
          onRetry={onRetry}
          isRetrying={isFetching}
          className={cn(
            'shrink-0 px-4 py-2 font-sans-display',
            results.length > 0 && 'border-kallo-border/60 border-t'
          )}
        />
      )}
    </div>
  );
}
