'use client';

import { Check, ChevronDown, ChevronsUpDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/core/ui/cn';
import { formatSize } from '@/lib/domain/scan/amount';
import {
  basesFor,
  draftToFood,
  fieldError,
  fieldTexts,
  isDraftValid,
  type ScanBasis,
} from '@/lib/domain/scan/editor';
import type { ScanFood } from '@/lib/domain/scan/food';
import {
  SCAN_MACRO_DEFINITIONS,
  SCAN_MICRONUTRIENT_DEFINITIONS,
  type ScanNutrientDefinition,
} from '@/lib/domain/scan/nutrients';
import {
  SCAN_BARE,
  SCAN_PRIMARY,
  ScanBody,
  ScanFooter,
  ScanHeader,
} from '../frame/chrome';
import { useScanOnPhone } from '../frame/shell';
import { SCAN_FIELD, ScanEditorNutrient, scanEditorGroup } from './field';

/**
 * Edit everything about a food — its name, what its values are per, the four
 * the log requires and every other nutrient the app knows — or type one from
 * scratch ("New food"). On a computer the fields are Log weight's, two to a
 * row; on a phone each nutrient is one row in a box. The other nutrients fold
 * away until asked for. Done hands back the edited food; nothing is saved
 * until Add meal on the result.
 */
export function ScanFoodEditor({
  food,
  isNew,
  onDone,
  onCancel,
  onClose,
}: {
  food: ScanFood;
  isNew: boolean;
  onDone: (food: ScanFood) => void;
  /** Back to where the editor opened from. */
  onCancel: () => void;
  /** Closes the dialog. */
  onClose: () => void;
}) {
  const t = useTranslations('logging');
  const [name, setName] = useState(food.name);
  const [basis, setBasis] = useState<ScanBasis>({
    amount: food.basisAmount,
    unit: food.unit,
  });
  const [fields, setFields] = useState(() => fieldTexts(food.values));
  const [moreOpen, setMoreOpen] = useState(false);
  const phone = useScanOnPhone();
  const valid = isDraftValid(name, fields);
  const basisLabel = (b: ScanBasis) =>
    b.unit === 'serving'
      ? `${b.amount} ${t('scan.servings', { count: b.amount })}`
      : formatSize(b.amount, b.unit);

  const field = (d: ScanNutrientDefinition) => (
    <ScanEditorNutrient
      key={d.key}
      nutrient={d.key}
      phone={phone}
      label={t(`ocrNutrients.${d.labelKey}`)}
      unit={d.unit}
      value={fields[d.key]}
      error={fieldError(d.key, fields[d.key])}
      onChange={(value) => setFields((f) => ({ ...f, [d.key]: value }))}
    />
  );
  const group = scanEditorGroup(phone);

  return (
    <>
      <ScanHeader
        title={t(isNew ? 'scan.newFood' : 'scan.edit')}
        closeLabel={t('scan.close')}
        onClose={onClose}
      />
      <ScanBody className="flex flex-col gap-4 pb-1">
        <label className="flex flex-col gap-1.5">
          <span className="font-medium text-[13px] text-kallo-text">
            {t('scan.foodName')}
          </span>
          <input
            aria-label={t('scan.foodName')}
            value={name}
            maxLength={200}
            onChange={(event) => setName(event.target.value)}
            className={SCAN_FIELD}
          />
        </label>
        <div className="flex items-center justify-between gap-3">
          <span className="font-medium text-[13px] text-kallo-text">
            {t('scan.valuesPer')}
          </span>
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={t('scan.valuesPer')}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-kallo-border bg-card px-3 font-medium text-[13px] text-kallo-text outline-none transition-colors hover:bg-kallo-hover"
            >
              {basisLabel(basis)}
              <ChevronsUpDown className="size-icon-small text-kallo-text-muted" />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="min-w-44 rounded-xl border-kallo-border/60 p-1.5"
            >
              {basesFor({ amount: food.basisAmount, unit: food.unit }).map(
                (b) => (
                  <DropdownMenuItem
                    key={`${b.amount}-${b.unit}`}
                    onSelect={() => setBasis(b)}
                    className="gap-2.5 rounded-lg px-2.5 py-2 text-[13px]"
                  >
                    <Check
                      className={cn(
                        'size-icon-inline',
                        !(b.amount === basis.amount && b.unit === basis.unit) &&
                          'opacity-0'
                      )}
                    />
                    {basisLabel(b)}
                  </DropdownMenuItem>
                )
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className={group}>{SCAN_MACRO_DEFINITIONS.map(field)}</div>
        <div>
          <button
            type="button"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((open) => !open)}
            className="-ml-1 inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-[13px] text-kallo-text-muted transition-colors hover:text-kallo-text"
          >
            <ChevronDown
              className={cn(
                'size-icon-small transition-transform',
                moreOpen && 'rotate-180'
              )}
            />
            {t('scan.otherNutrients')}
          </button>
          {moreOpen && (
            <div className={cn('mt-3', group)}>
              {SCAN_MICRONUTRIENT_DEFINITIONS.map(field)}
            </div>
          )}
        </div>
        <p className="text-kallo-text-muted text-xs">{t('scan.blankNote')}</p>
      </ScanBody>
      <ScanFooter>
        <button
          type="button"
          onClick={onCancel}
          className={`${SCAN_BARE} ml-auto`}
        >
          {t('scan.cancel')}
        </button>
        <button
          type="button"
          disabled={!valid}
          onClick={() => onDone(draftToFood(food, { name, basis, fields }))}
          className={SCAN_PRIMARY}
        >
          {t('scan.done')}
        </button>
      </ScanFooter>
    </>
  );
}
