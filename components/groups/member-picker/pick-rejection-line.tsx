'use client';

import { useTranslations } from 'next-intl';
import { labelFor } from '@/components/groups/invite/profile-identity';
import type { CircleMember } from '@/lib/actions/groups/types';
import {
  limitedMember,
  type PickRejection,
} from '@/lib/domain/social/group-picks/group-picks';

export function PickRejectionLine({
  rejection,
  members,
  failedLabel,
}: {
  rejection: PickRejection | null;
  members: readonly CircleMember[];
  failedLabel: string;
}) {
  const t = useTranslations('groups.circleLimit');
  if (!rejection) return null;

  const member = limitedMember(rejection, members);
  const text =
    rejection.kind === 'failed'
      ? failedLabel
      : member
        ? t('memberNamed', { name: labelFor(member.profile) })
        : t('memberGeneric');

  return (
    <p
      role="alert"
      className="text-left font-sans-display text-[13px] text-kallo-error leading-snug"
    >
      {text}
    </p>
  );
}
