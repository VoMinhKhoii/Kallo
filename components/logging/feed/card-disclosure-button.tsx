'use client';

import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/core/ui/cn';

interface CardDisclosureButtonProps {
  /** Accessible name — the card's own "toggle details" string. */
  label: string;
  isExpanded: boolean;
  onToggle: () => void;
}

export function CardDisclosureButton({
  label,
  isExpanded,
  onToggle,
}: CardDisclosureButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-expanded={isExpanded}
      onClick={onToggle}
      className="absolute inset-0 z-10 flex size-full cursor-pointer touch-manipulation items-start justify-end rounded-[22px] p-4 text-kallo-text-muted transition-colors hover:text-kallo-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-kallo-accent focus-visible:ring-offset-2 focus-visible:ring-offset-kallo-surface"
    >
      <ChevronDown
        className={cn(
          'm-[3px] size-[18px] stroke-[1.5] transition-transform duration-200',
          isExpanded && 'rotate-180'
        )}
      />
    </button>
  );
}
