'use client';

import { Loader2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { dialogShell } from '@/components/shared/dialog-shell/dialog-shell';
import { NutritionSummary } from '@/components/shared/nutrition/nutrition-summary';
import { ResponsiveModal } from '@/components/shared/responsive-modal';
import { useKeyedAction } from '@/hooks/ui/use-async-action';
import { capitalizeFirst } from '@/lib/core/text/capitalize';
import {
  type MealEditDraft,
  stepWhole,
  sumTotals,
} from '@/lib/domain/meals/meal-edit/meal-edit-draft';
import { roundToTotal } from '@/lib/domain/meals/rounded-rows';
import {
  canStepServingMultiplier,
  formatServingTimes,
} from '@/lib/domain/meals/serving-ladder';
import { MealEditDish } from './meal-edit-dish';
import { MealEditStepperRow } from './meal-edit-stepper-row';

interface MealEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The meal as it stands when the dialog opens. */
  initial: MealEditDraft;
  /** The meal's words, under the title. */
  subtitle?: string;
  /** The dish tapped on the card, which the dialog opens scrolled to. */
  openOnDish?: string;
  /** "Save" for a saved meal, "Done" for an unsaved one. */
  commitLabel: string;
  onCommit: (draft: MealEditDraft) => Promise<void> | void;
}

/**
 * Edit a meal: the whole meal on top — its calories, bar, legend and a Whole
 * meal stepper — then every dish with Servings, Amount and, for a dish with a
 * vessel, Size. A dialog on desktop, a bottom sheet on phones.
 */
export function MealEditDialog(props: MealEditDialogProps) {
  const t = useTranslations('logging.mealEdit');
  // A save in flight holds the dialog: Escape, the backdrop, the × or a
  // drag-down would throw the edits away if the request then failed.
  const { isLocked: saving, run } = useKeyedAction<'save'>();
  return (
    <ResponsiveModal
      open={props.open}
      onOpenChange={props.onOpenChange}
      dismissible={!saving}
      title={t('title')}
      subtitle={props.subtitle && capitalizeFirst(props.subtitle)}
      dialogClassName="sm:max-w-[440px]"
      bodyClassName="px-4 pt-1 pb-[max(env(safe-area-inset-bottom),1rem)] md:px-[22px] md:pt-3 md:pb-[18px]"
    >
      {/* Remounted per open, so a cancelled edit never comes back. */}
      {props.open && (
        <MealEditBody
          key="body"
          {...props}
          saving={saving}
          onCommit={async (draft) => {
            await run('save', async () => {
              await props.onCommit(draft);
              props.onOpenChange(false);
            });
          }}
        />
      )}
    </ResponsiveModal>
  );
}

function MealEditBody({
  onOpenChange,
  initial,
  openOnDish,
  commitLabel,
  onCommit,
  saving,
}: MealEditDialogProps & {
  saving: boolean;
}) {
  const t = useTranslations('logging.mealEdit');
  const locale = useLocale();
  const [draft, updateDraft] = useState(initial);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const errorId = useId();
  const setDraft = (next: MealEditDraft) => {
    setUnconfirmed(false);
    updateDraft(next);
  };
  const totals = sumTotals(draft.dishes);
  const dishKcal = roundToTotal(
    draft.dishes.map((dish) => sumTotals([dish]).kcal),
    totals.kcal
  );

  const commit = async () => {
    setUnconfirmed(false);
    try {
      await onCommit(draft);
    } catch {
      setUnconfirmed(true);
    }
  };

  return (
    <div data-meal-editor className="flex min-h-0 flex-col font-sans-display">
      <div className="min-h-0 overflow-y-auto overscroll-contain">
        <fieldset disabled={saving} className="min-w-0">
          <NutritionSummary totals={totals} />
          <div className="mt-4 rounded-xl border border-kallo-border/60 bg-card px-3.5">
            <MealEditStepperRow
              label={t('wholeMeal')}
              value={formatServingTimes(draft.whole, locale)}
              minusLabel={t('lessWhole')}
              plusLabel={t('moreWhole')}
              onMinus={
                canStepServingMultiplier(draft.whole, -1)
                  ? () => setDraft(stepWhole(draft, -1))
                  : undefined
              }
              onPlus={() => setDraft(stepWhole(draft, 1))}
            />
          </div>
          {draft.dishes.map((dish, i) => (
            <MealEditDish
              key={dish.key}
              draft={draft}
              dish={dish}
              kcal={dishKcal[i]}
              openedOn={openOnDish === dish.key}
              onDraft={setDraft}
            />
          ))}
        </fieldset>
      </div>
      {unconfirmed && (
        <p role="alert" id={errorId} className={`mt-3 ${dialogShell.error}`}>
          {t('saveUnconfirmed')}
        </p>
      )}
      <div className="mt-3 flex shrink-0 items-center justify-end gap-2 md:mt-5">
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          disabled={saving}
          className={dialogShell.quietAction}
        >
          {t('cancel')}
        </button>
        <button
          type="button"
          onClick={commit}
          disabled={saving}
          aria-busy={saving}
          aria-describedby={unconfirmed ? errorId : undefined}
          className={dialogShell.primaryAction}
        >
          {saving && <Loader2 className="size-icon-small animate-spin" />}
          {saving ? t('saving') : commitLabel}
        </button>
      </div>
    </div>
  );
}
