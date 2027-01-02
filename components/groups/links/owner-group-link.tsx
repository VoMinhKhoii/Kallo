'use client';

import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { usePremiumGuard } from '@/components/billing/premium-guard-provider';
import { ConfirmDialog } from '@/components/shared/confirm-dialog/confirm-dialog';
import { Button } from '@/components/ui/button';
import { useGroupLink } from '@/hooks/social/circle/use-invites';
import type { ManageGroupLink } from '@/lib/api/contracts/social/invites';
import { ApiError } from '@/lib/core/errors/client';
import { ShareLink } from './share-link';

export function OwnerGroupLink({
  groupId,
  groupName,
}: {
  groupId: string;
  groupName: string;
}) {
  const t = useTranslations('groups.groupLink');
  const { requirePremium } = usePremiumGuard();
  const { state, change } = useGroupLink(groupId);
  const busy = change.isPending || state.isFetching;

  function update(input: ManageGroupLink) {
    if (change.isPending) return;
    if (input.action === 'create' && !requirePremium('unlimited_circle'))
      return;
    change.mutate(input, {
      onSuccess: () => {
        if (input.action === 'disable')
          toast.success(t('disabled'), { id: 'group-link' });
      },
      onError: (error) => {
        console.error('Could not update group link', error);
        const locked = error instanceof ApiError && error.status === 402;
        toast.error(t(locked ? 'premium' : 'writeError'), { id: 'group-link' });
      },
    });
  }

  if (state.isError)
    return (
      <div className="space-y-2 px-1.5 font-sans-display text-kallo-text-muted text-sm">
        <p>{t('loadError')}</p>
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => state.refetch()}
        >
          {t('retry')}
        </Button>
      </div>
    );
  if (!state.data)
    return (
      <div
        aria-busy="true"
        className="h-12 animate-pulse rounded-xl bg-kallo-track"
      />
    );
  const { link } = state.data;
  if (!link)
    return (
      <div className="space-y-3 px-1.5 font-sans-display text-sm">
        <p className="text-kallo-text-muted">{t('ownerNote')}</p>
        <Button
          type="button"
          className="h-11 w-full rounded-xl bg-kallo-btn text-kallo-btn-ink"
          disabled={busy}
          onClick={() => update({ action: 'create' })}
        >
          {t('create')}
        </Button>
      </div>
    );
  return (
    <div className="space-y-1 px-1.5">
      <ShareLink
        link={link}
        label={t('manage')}
        text={t('shareText', { group: groupName })}
      />
      <ConfirmDialog
        key={link.code}
        trigger={
          <Button
            variant="ghost"
            className="h-11 w-full rounded-xl font-sans-display text-kallo-error hover:bg-kallo-hover hover:text-kallo-error"
            disabled={busy}
          >
            {t('disable')}
          </Button>
        }
        title={t('disableTitle')}
        description={t('disableNote')}
        tone="destructive"
        confirmLabel={t('disable')}
        cancelLabel={t('cancel')}
        onConfirm={() => update({ action: 'disable', code: link.code })}
      />
    </div>
  );
}
