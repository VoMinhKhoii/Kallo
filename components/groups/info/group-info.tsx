'use client';

import { useTranslations } from 'next-intl';
import { GroupInfoPanel } from '@/components/groups/info/group-info-panel';
import { InlineRetry } from '@/components/shared/inline-retry/inline-retry';
import { useQueryRetry } from '@/hooks/recovery/use-query-retry';
import { useChatGroup } from '@/hooks/social/circle/use-chat-groups';
import { useGroupAccessLost } from '@/hooks/social/circle/use-group-access-lost';

export function GroupInfo({ groupId }: { groupId: string }) {
  const t = useTranslations('groups');
  const common = useTranslations('common');
  const detail = useChatGroup(groupId);
  const refused = useGroupAccessLost(detail);
  const { failed, retrying, retry } = useQueryRetry(detail);
  const group = detail.data;

  if (refused || (group && group.kind !== 'group')) {
    return <p className="p-4 text-center text-sm">{t('page.groupGone')}</p>;
  }

  if (group) return <GroupInfoPanel group={group} />;

  if (failed) {
    return (
      <InlineRetry
        className="p-4"
        message={t('info.loadError')}
        isRetrying={retrying}
        onRetry={retry}
      />
    );
  }

  return (
    <p role="status" className="p-4 text-center text-kallo-text-muted text-sm">
      {common('loading')}
    </p>
  );
}
