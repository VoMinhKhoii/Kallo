import type { FilledIcon } from '@kallo/icons';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { FormItem } from '@/components/ui/form';
import { cn } from '@/lib/core/ui/cn';

export const FIELD_CLASS =
  'h-9 w-full rounded-lg border border-kallo-border bg-card px-3 text-sm text-kallo-text outline-none transition-colors placeholder:text-kallo-text-muted hover:border-kallo-accent/50 focus:border-kallo-accent';

interface SettingsRowProps {
  label: ReactNode;
  description?: ReactNode;
  htmlFor?: string;
  className?: string;
  children?: ReactNode;
}

export function SettingsRow({
  label,
  description,
  htmlFor,
  className,
  children,
}: SettingsRowProps) {
  const labelBlock = (
    <div className="min-w-0">
      {htmlFor ? (
        <label
          className="text-sm text-kallo-text leading-normal"
          htmlFor={htmlFor}
        >
          {label}
        </label>
      ) : (
        <p className="text-sm text-kallo-text leading-normal">{label}</p>
      )}
      {description && (
        <p className="mt-0.5 max-w-prose text-detail text-kallo-text-muted">
          {description}
        </p>
      )}
    </div>
  );

  return (
    <div
      className={cn(
        'flex min-h-[52px] flex-wrap items-center justify-between gap-x-6 gap-y-2 py-2.5',
        className
      )}
    >
      {labelBlock}
      {children}
    </div>
  );
}

export function PlanRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <FormItem className="flex @lg:flex-row flex-col @lg:items-center @lg:gap-4 gap-2 py-3">
      <p className="@lg:w-20 shrink-0 text-sm text-kallo-text leading-normal">
        {label}
      </p>
      <div className="min-w-0 flex-1">{children}</div>
    </FormItem>
  );
}

interface OptionStripItem<T extends string | number> {
  value: T;
  label: string;
  description?: string;
  icon?: LucideIcon;
  activeIcon?: FilledIcon;
}

interface OptionStripProps<T extends string | number> {
  options: OptionStripItem<T>[];
  value: T;
  onChange: (value: T) => void;
  label?: string;
}

export function OptionStrip<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: OptionStripProps<T>) {
  return (
    <div
      role={label ? 'group' : undefined}
      aria-label={label}
      className="flex rounded-lg bg-kallo-track p-0.5"
    >
      {options.map((opt) => {
        const selected = value === opt.value;
        const Icon = selected ? (opt.activeIcon ?? opt.icon) : opt.icon;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(opt.value)}
            className={cn(
              'flex min-h-8 min-w-0 flex-1 flex-col items-center justify-center rounded-md px-2 py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-kallo-accent/40',
              selected
                ? 'bg-kallo-thumb text-kallo-text shadow-sm'
                : 'text-kallo-text-muted hover:text-kallo-text'
            )}
          >
            <span className="flex items-center gap-1.5 font-medium text-detail">
              {Icon && <Icon className="size-icon-small" aria-hidden />}
              {opt.label}
            </span>
            {opt.description && (
              <span className="text-xs leading-normal tabular-nums opacity-70">
                {opt.description}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
