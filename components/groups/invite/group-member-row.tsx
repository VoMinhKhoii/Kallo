'use client';

import { Check } from 'lucide-react';
import type { CircleMember } from '@/lib/actions/groups/types';
import { cn } from '@/lib/core/ui/cn';
import { labelFor, ProfileIdentity } from './profile-identity';

export const GROUP_MEMBER_ROW_HEIGHT = 56;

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
        style={{ minHeight: GROUP_MEMBER_ROW_HEIGHT }}
        className={cn(
          'flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-kallo-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-kallo-accent focus-visible:ring-inset disabled:opacity-50',
          isSelected && 'bg-kallo-hover font-semibold'
        )}
      >
        <ProfileIdentity profile={member.profile} />
        <span
          aria-hidden="true"
          className={cn(
            'ml-auto flex size-6 shrink-0 items-center justify-center rounded-full border',
            isSelected
              ? 'border-kallo-text bg-kallo-text text-kallo-surface'
              : 'border-kallo-border'
          )}
        >
          {isSelected && <Check className="size-icon-inline" />}
        </span>
      </button>
    </li>
  );
}
