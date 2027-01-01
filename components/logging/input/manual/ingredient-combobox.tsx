'use client';

import { useTranslations } from 'next-intl';
import { useId, useRef, useState } from 'react';
import { IngredientSearchPanel } from '@/components/logging/input/manual/ingredient-search-panel';
import { useStateWord } from '@/components/logging/input/manual/manual-food-row';
import { useIngredientSearch } from '@/hooks/meals/queries/use-ingredient-search';
import { isComposingKey } from '@/lib/core/ui/input-composition';
import {
  ingredientName,
  type IngredientSearchResult,
} from '@/lib/domain/logging/manual-logging';

const EMPTY_RESULTS: IngredientSearchResult[] = [];

interface IngredientComboboxProps {
  rowId: string;
  /** The user's raw typed text — the source of truth for the input value. */
  query: string;
  ingredient: IngredientSearchResult | null;
  disabled?: boolean;
  autoFocus?: boolean;
  onQueryChange: (text: string) => void;
  onSelect: (ingredient: IngredientSearchResult) => void;
  inputRef?: (el: HTMLInputElement | null) => void;
}

export function IngredientCombobox({
  rowId,
  query,
  ingredient,
  disabled,
  autoFocus,
  onQueryChange,
  onSelect,
  inputRef,
}: IngredientComboboxProps) {
  const t = useTranslations('logging');
  const stateWord = useStateWord();
  const listboxId = useId();
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const inputEl = useRef<HTMLInputElement | null>(null);
  const search = useIngredientSearch(query, open);
  const { data, isForEarlierQuery } = search;
  // Stable fallback identity — `data ?? []` inline would mint a new array
  // every render and re-trigger the render-adjustment below forever.
  const results = data ?? EMPTY_RESULTS;

  // Re-anchor the highlight when a new result set lands.
  const [prevResults, setPrevResults] = useState(results);
  if (prevResults !== results) {
    setPrevResults(results);
    setHighlighted(0);
  }

  const select = (result: IngredientSearchResult) => {
    if (isForEarlierQuery) return;
    onSelect(result);
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (isComposingKey(e.nativeEvent)) return;
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      setOpen(true);
      return;
    }
    if (!open) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlighted((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlighted((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const result = results[highlighted];
      if (result) select(result);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div
      className="relative min-w-0 flex-1"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <input
        ref={(el) => {
          inputEl.current = el;
          inputRef?.(el);
        }}
        type="text"
        role="combobox"
        // eslint-disable-next-line jsx-a11y/no-autofocus -- opening manual mode should raise the mobile keyboard
        autoFocus={autoFocus}
        aria-expanded={open}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-label={t('manualLogging.searchPlaceholder')}
        value={query}
        onChange={(e) => {
          // Typing replaces the query and invalidates the previous pick.
          onQueryChange(e.target.value);
          setHighlighted(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKeyDown}
        placeholder={t('manualLogging.searchPlaceholder')}
        disabled={disabled}
        className="w-full rounded-xl border border-kallo-border/50 bg-kallo-hover/10 px-3 py-2 font-sans-display text-kallo-text text-sm desk:text-base transition-colors placeholder:text-kallo-text-muted/40 focus:border-kallo-accent/50 focus:outline-none disabled:opacity-50"
      />
      {/* The picked DB entry's name — what's saved is the raw text above; this
          shows which composition entry supplies the nutrition. */}
      {ingredient && ingredientName(ingredient) !== query.trim() && (
        <p className="mt-1 truncate px-1 font-sans-display text-kallo-text-muted text-xs desk:text-sm">
          {ingredientName(ingredient)}
          {ingredient.stateLabel && (
            <span className="text-kallo-text">
              {' · '}
              {stateWord(ingredient.stateLabel)}
            </span>
          )}
        </p>
      )}
      {open && (
        <IngredientSearchPanel
          listboxId={listboxId}
          rowId={rowId}
          search={search}
          results={results}
          highlighted={highlighted}
          onHighlight={setHighlighted}
          onPick={select}
          onRetry={() => {
            search.retry();
            inputEl.current?.focus();
          }}
          onEscape={() => {
            inputEl.current?.focus();
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}
