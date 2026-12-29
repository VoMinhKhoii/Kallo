'use client';

import { Check, ChevronDown, ChevronsUpDown, Minus, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ReactNode, useId, useState } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/core/ui/cn';
import type { ScanPortion } from '@/lib/domain/scan/amount';

/** One portion a result can be logged by: "Serving", "Pack", "Custom". */
export interface ScanPortionChoice {
  value: ScanPortion;
  /** The menu row ("Serving"). */
  label: string;
  /** What the Portion row shows once chosen ("100 ml / serving"). */
  display: string;
  /** The menu row's muted size ("100 ml"). */
  detail?: string;
}

/** Edit meal's row and its − / + buttons (`MealEditStepperRow`). */
const ROW =
  'flex min-h-[46px] items-center gap-2.5 font-sans-display text-kallo-text text-sm';
const STEP =
  'flex h-7 w-7 items-center justify-center rounded-md border border-kallo-border bg-card text-kallo-text transition-colors hover:bg-kallo-hover disabled:pointer-events-none disabled:opacity-40';

/**
 * The result's amount, in Edit meal's box: hairline rows of 46px. Portion (a
 * pull-down, checked on the current choice), Amount (− value +), the cups for
 * a drink's custom amount, and, when the food has any, "Other nutrients",
 * which folds them out inside the same box.
 */
export function ScanAmountCard({
  choices,
  selected,
  onSelect,
  amount,
  canDecrease,
  canIncrease,
  onStep,
  cups,
  otherNutrients,
  disabled,
}: {
  choices: ScanPortionChoice[];
  selected: ScanPortion;
  onSelect: (portion: ScanPortion) => void;
  /** The Amount row's value: "1 serving", or the typed custom amount. */
  amount: ReactNode;
  canDecrease: boolean;
  canIncrease: boolean;
  onStep: (direction: 1 | -1) => void;
  cups?: ReactNode;
  /** What "Other nutrients" folds out; absent when the food lists nothing
   *  beyond its macros. */
  otherNutrients?: ReactNode;
  disabled: boolean;
}) {
  const t = useTranslations('logging.scan');
  const current =
    choices.find((choice) => choice.value === selected) ?? choices[0];
  const menu = choices.length > 1 && !disabled;
  const [open, setOpen] = useState(false);
  const foldId = useId();
  return (
    <section className="mt-4 divide-y divide-kallo-border rounded-xl border border-kallo-border/60 bg-card px-3.5">
      <div className={ROW}>
        <span className="flex-1">{t('portion')}</span>
        {menu ? (
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={t('portion')}
              className="-mr-1.5 flex items-center gap-1 rounded-md px-1.5 py-1 text-kallo-text-muted outline-none transition-colors hover:bg-kallo-hover/50 hover:text-kallo-text"
            >
              {current.display}
              <ChevronsUpDown className="size-icon-small" />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="min-w-52 rounded-xl border-kallo-border/60 p-1.5"
            >
              {choices.map((choice) => (
                <DropdownMenuItem
                  key={choice.value}
                  onSelect={() => {
                    if (choice.value !== selected) onSelect(choice.value);
                  }}
                  className="gap-2.5 rounded-lg px-2.5 py-2 text-[13px]"
                >
                  <Check
                    className={cn(
                      'size-icon-inline',
                      choice.value !== selected && 'opacity-0'
                    )}
                  />
                  <span className="flex-1">{choice.label}</span>
                  {choice.detail && (
                    <span className="text-kallo-text-muted">
                      {choice.detail}
                    </span>
                  )}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <span className="text-kallo-text-muted">{current.display}</span>
        )}
      </div>
      <div>
        <div className={ROW}>
          <span className="flex-1">{t('amount')}</span>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              aria-label={t('decrease')}
              disabled={disabled || !canDecrease}
              onClick={() => onStep(-1)}
              className={STEP}
            >
              <Minus className="size-icon-action" />
            </button>
            <div className="min-w-[84px] text-center">{amount}</div>
            <button
              type="button"
              aria-label={t('increase')}
              disabled={disabled || !canIncrease}
              onClick={() => onStep(1)}
              className={STEP}
            >
              <Plus className="size-icon-action" />
            </button>
          </div>
        </div>
        {cups && <div className="pt-1 pb-3">{cups}</div>}
      </div>
      {otherNutrients && (
        <div>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={foldId}
            onClick={() => setOpen((was) => !was)}
            className={cn(ROW, 'w-full text-left')}
          >
            <span className="flex-1">{t('otherNutrients')}</span>
            <ChevronDown
              className={cn(
                'size-icon-small text-kallo-text-muted transition-transform duration-300',
                open && 'rotate-180'
              )}
            />
          </button>
          <div
            id={foldId}
            inert={!open}
            className={cn(
              'grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
              open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
            )}
          >
            <div className="min-h-0 overflow-hidden">{otherNutrients}</div>
          </div>
        </div>
      )}
    </section>
  );
}
