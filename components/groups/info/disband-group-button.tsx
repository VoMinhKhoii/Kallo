'use client';

import { Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ConfirmDialog } from '@/components/shared/confirm-dialog/confirm-dialog';
import { useDisbandChatGroup } from '@/hooks/social/circle/use-chat-groups';
import { usePathname, useRouter } from '@/i18n/navigation';
import type { ChatGroupDetail } from '@/lib/actions/chat-groups/types';
import { circleGroupHref } from '@/lib/domain/social/circle-routes';

export function DisbandGroupButton({ group }: { group: ChatGroupDetail }) {
  const t = useTranslations('groups.info');
  const feed = useTranslations('groups.feed');
  const router = useRouter();
  const pathname = usePathname();
  const remove = useDisbandChatGroup(group.id);
  return (
    <ConfirmDialog
      trigger={
        <button
          type="button"
          className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-left font-medium font-sans-display text-[13px] text-kallo-error hover:bg-kallo-hover"
        >
          <Trash2 className="size-icon-inline" aria-hidden="true" />
          {t('disband')}
        </button>
      }
      title={t('disbandTitle', { name: group.name ?? '' })}
      description={t('disbandBody')}
      confirmLabel={t('disbandConfirm')}
      cancelLabel={feed('cancel')}
      tone="destructive"
      pending={remove.isPending}
      onConfirm={(event) => {
        event.preventDefault();
        remove.mutate(undefined, {
          onSuccess: () => {
            if (pathname === circleGroupHref(group.id))
              router.replace('/circle');
          },
        });
      }}
    />
  );
}
