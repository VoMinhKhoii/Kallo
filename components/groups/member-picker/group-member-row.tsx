'use client';

import { Check } from 'lucide-react';
import {
  labelFor,
  ProfileIdentity,
} from '@/components/groups/invite/profile-identity';
import type { CircleMember } from '@/lib/actions/groups/types';
import { cn } from '@/lib/core/ui/cn';

export function GroupMemberRow({
  member,
  isSelected,
  onToggle,
  disabled,
}: {
  member: CircleMember;
  isSelected: boolean;
  onToggle: () => void;
  disabled?: boolean;
}) {
  return (
    <li>
      <button
        type="button"
        disabled={disabled}
        onClick={onToggle}
        aria-pressed={isSelected}
        aria-label={labelFor(member.profile)}
        className={cn(
          'group flex min-h-14 w-full items-center gap-3 rounded-xl px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-kallo-accent focus-visible:ring-inset disabled:opacity-50',
          isSelected && 'font-semibold'
        )}
      >
        <ProfileIdentity profile={member.profile} />
        <span
          aria-hidden="true"
          className={cn(
            'ml-auto flex size-6 shrink-0 items-center justify-center rounded-full border',
            isSelected
              ? 'border-kallo-text bg-kallo-text text-kallo-surface'
              : 'border-kallo-border transition-colors group-hover:border-kallo-text-muted'
          )}
        >
          {isSelected && <Check className="size-icon-inline" />}
        </span>
      </button>
    </li>
  );
}
