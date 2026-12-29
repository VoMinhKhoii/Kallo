import type { ReactNode } from 'react';
import { cn } from '@/lib/core/ui/cn';

interface SettingsGroupProps {
  className?: string;
  children: ReactNode;
}

/**
 * A run of settings rows with no card around it, split by hairlines
 * (`divide-y`) the way Claude's settings are.
 */
export function SettingsGroup({ className, children }: SettingsGroupProps) {
  return (
    <section className={cn('divide-y divide-kallo-border', className)}>
      {children}
    </section>
  );
}

export { SettingsRow } from '@/components/shared/form-controls/form-controls';
