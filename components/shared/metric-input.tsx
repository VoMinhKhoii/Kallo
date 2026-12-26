import type { ComponentProps } from 'react';
import { DecimalInput } from '@/components/shared/decimal-input';
import { FIELD_CLASS } from '@/components/shared/form-controls/form-controls';

interface MetricInputProps extends ComponentProps<typeof DecimalInput> {
  unit?: string;
}

export function MetricInput({ unit, integer, ...props }: MetricInputProps) {
  return (
    <div className="relative w-28">
      <DecimalInput
        {...props}
        integer={integer}
        inputMode={integer ? 'numeric' : 'decimal'}
        className={`${FIELD_CLASS} pr-10 tabular-nums`}
      />
      {unit && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[13px] text-kallo-text-muted"
        >
          {unit}
        </span>
      )}
    </div>
  );
}
