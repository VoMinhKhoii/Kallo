'use client';

import { cn } from '@/lib/core/ui/cn';

/** Log weight's field: 44px, 12px corners, the figure in mono. */
export const SCAN_FIELD =
  'h-11 w-full rounded-xl border border-kallo-border bg-card px-3 text-base text-kallo-text outline-none transition-colors placeholder:text-kallo-text-muted hover:border-kallo-accent/50 focus:border-kallo-accent';

/**
 * One nutrient in the editor, as Log weight asks for a weight: the name over a
 * 44px field with the unit inside it. Blank shows a grey "—" and saves as
 * unknown; "0" is ink and saves as zero.
 */
export function ScanEditorField({
  label,
  unit,
  value,
  error,
  onChange,
}: {
  label: string;
  unit: string;
  value: string;
  error: boolean;
  onChange: (value: string) => void;
}) {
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
            'pr-12 font-mono tabular-nums',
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
