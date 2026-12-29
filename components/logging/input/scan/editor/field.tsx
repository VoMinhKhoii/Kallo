'use client';

import type { LucideIcon } from 'lucide-react';
import {
  COMPOSITION_COLORS,
  COMPOSITION_ICONS,
} from '@/components/shared/nutrition/composition';
import { cn } from '@/lib/core/ui/cn';

/** Log weight's field: 44px, 12px corners. */
export const SCAN_FIELD =
  'h-11 w-full rounded-xl border border-kallo-border bg-card px-3 text-base text-kallo-text outline-none transition-colors placeholder:text-kallo-text-muted hover:border-kallo-accent/50 focus:border-kallo-accent';

const MACRO_KEY = {
  proteinGrams: 'protein',
  carbsGrams: 'carbohydrate',
  fatGrams: 'fat',
} as const;

/**
 * How the editor lays its nutrients out: on a phone, rows in the result's
 * hairline box; on a computer, Log weight's fields two to a row.
 */
export function scanEditorGroup(phone: boolean): string {
  return phone
    ? 'divide-y divide-kallo-border/60 rounded-xl border border-kallo-border/60 bg-card px-3.5'
    : 'grid grid-cols-2 gap-3';
}

/** One nutrient: a phone row (a macro with its glyph) or a computer field. */
export function ScanEditorNutrient({
  nutrient,
  phone,
  ...props
}: ScanEditorFieldProps & { nutrient: string; phone: boolean }) {
  if (!phone) return <ScanEditorField {...props} />;
  const macro = MACRO_KEY[nutrient as keyof typeof MACRO_KEY];
  return (
    <ScanEditorRow
      {...props}
      icon={macro ? COMPOSITION_ICONS[macro] : undefined}
      iconColor={macro ? COMPOSITION_COLORS[macro] : undefined}
    />
  );
}

interface ScanEditorFieldProps {
  label: string;
  unit: string;
  value: string;
  error: boolean;
  /** A macro's glyph, shown in the phone row. */
  icon?: LucideIcon;
  iconColor?: string;
  onChange: (value: string) => void;
}

/**
 * One nutrient in the editor, as Log weight asks for a weight: the name over a
 * 44px field with the unit inside it. Blank shows a grey "—" and saves as
 * unknown; "0" is ink and saves as zero.
 */
function ScanEditorField({
  label,
  unit,
  value,
  error,
  onChange,
}: ScanEditorFieldProps) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className="truncate font-medium text-[13px] text-kallo-text">
        {label}
      </span>
      <span className="relative">
        <input
          aria-label={label}
          aria-invalid={error || undefined}
          inputMode="decimal"
          value={value}
          placeholder="—"
          onChange={(event) => onChange(event.target.value)}
          className={cn(
            SCAN_FIELD,
            'pr-12 tabular-nums',
            error &&
              'border-kallo-danger/50 text-kallo-danger hover:border-kallo-danger/50 focus:border-kallo-danger'
          )}
        />
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-kallo-text-muted text-xs">
          {unit}
        </span>
      </span>
    </label>
  );
}

/**
 * The same nutrient as a phone row, the way the editor read before the web
 * redesign: the name (a macro keeps its coloured glyph), the value
 * right-aligned, the unit muted. Rows sit in the result's hairline box.
 */
function ScanEditorRow({
  label,
  unit,
  value,
  error,
  icon: Icon,
  iconColor,
  onChange,
}: ScanEditorFieldProps) {
  return (
    <label className="flex min-h-[52px] items-center gap-2">
      {Icon && (
        <Icon className="size-4 shrink-0" style={{ color: iconColor }} />
      )}
      <span className="min-w-0 flex-1 truncate text-[16px] text-kallo-text">
        {label}
      </span>
      <input
        aria-label={label}
        aria-invalid={error || undefined}
        inputMode="decimal"
        value={value}
        placeholder="—"
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          'w-24 bg-transparent text-right text-[16px] tabular-nums outline-none placeholder:text-kallo-text-muted',
          error ? 'text-kallo-danger' : 'text-kallo-text'
        )}
      />
      <span className="w-9 text-[14px] text-kallo-text-muted">{unit}</span>
    </label>
  );
}
