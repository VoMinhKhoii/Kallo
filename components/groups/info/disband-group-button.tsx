'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog/confirm-dialog';
import { useRouter } from '@/i18n/navigation';
import type {
  ChatGroupDetail,
  ChatGroupIdentity,
} from '@/lib/actions/chat-groups/types';
import { disbandGroup } from '@/lib/domain/social/chat/client';
import {
  chatGroupsKeys,
  shareThreadKeys,
} from '@/lib/domain/social/query-keys';

export function DisbandGroupButton({ group }: { group: ChatGroupDetail }) {
  const t = useTranslations('groups.info');
  const feed = useTranslations('groups.feed');
  const client = useQueryClient();
  const router = useRouter();
  const remove = useMutation({
    mutationFn: () => disbandGroup(group.id),
    onSuccess: async () => {
      const detail = { queryKey: chatGroupsKeys.detail(group.id) };
      const lists = { queryKey: chatGroupsKeys.lists() };
      await Promise.all([
        client.cancelQueries(detail),
        client.cancelQueries(lists),
      ]);
      toast.dismiss('delete-group-' + group.id);
      client.removeQueries(detail);
      client.removeQueries({ queryKey: shareThreadKeys.all });
      client.setQueriesData<ChatGroupIdentity[]>(lists, (current) =>
        current?.filter((g) => g.id !== group.id)
      );
      void client.invalidateQueries(lists);
    },
    onError: (error) => {
      console.error('Could not delete group', error);
      toast.error(t('disbandError'), { id: 'delete-group-' + group.id });
    },
  });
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
            router.replace('/circle');
          },
        });
      }}
    />
  );
}
