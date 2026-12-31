'use client';

import { RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { usePremiumGuard } from '@/components/billing/premium-guard-provider';
import { ConfirmDialog } from '@/components/shared/confirm-dialog/confirm-dialog';
import { Button } from '@/components/ui/button';
import { useGroupLink } from '@/hooks/social/circle/use-group-links';
import type { LinkManagement } from '@/lib/api/contracts/social/group-links';
import { ApiError } from '@/lib/core/errors/client';

import { CopyGroupLink } from './copy-group-link';

export function OwnerGroupLink({ groupId }: { groupId: string }) {
  const t = useTranslations('groups.groupLink');
  const { requirePremium } = usePremiumGuard();
  const { state, change } = useGroupLink(groupId);
  const busy = change.isPending || state.isFetching;
  const link = state.data?.link;
  function update(input: LinkManagement) {
    if (change.isPending) return;
    if (
      (input.action === 'create' || input.action === 'approve') &&
      !requirePremium('unlimited_circle')
    )
      return;
    change.mutate(input, {
      onSuccess: () =>
        toast.success(
          t(
            input.action === 'approve'
              ? 'approved'
              : input.action === 'decline'
                ? 'declined'
                : input.action === 'create'
                  ? 'created'
                  : 'revoked'
          ),
          { id: 'group-link' }
        ),
      onError: (error) => {
        console.error('Could not update group link', error);
        const status = error instanceof ApiError ? error.status : 0;
        toast.error(
          t(
            status === 409
              ? 'atCapacity'
              : status === 402
                ? 'premium'
                : 'writeError'
          ),
          { id: 'group-link' }
        );
      },
    });
  }
  if (state.isError)
    return (
      <div className="space-y-2 text-kallo-text-muted text-sm">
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
    <div className="space-y-3 px-1.5 font-sans-display text-sm">
      <CopyGroupLink link={link} busy={busy} />
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-medium">
          {t('queue', { count: state.data.requests.length })}
        </h3>
        <Button
          size="icon"
          variant="ghost"
          className="size-11"
          aria-label={t('refresh')}
          disabled={busy}
          onClick={() => state.refetch()}
        >
          <RefreshCw />
        </Button>
      </div>
      {state.data.requests.map(({ requestId, displayName, handle }) => {
        const label = displayName
          ? `${displayName} (@${handle})`
          : `@${handle}`;
        return (
          <div
            key={requestId}
            className="space-y-2 border-kallo-border border-t pt-3"
          >
            <p className="font-medium [overflow-wrap:anywhere]">{label}</p>
            <div className="flex flex-wrap items-center gap-2">
              <ConfirmDialog
                trigger={
                  <Button
                    className="min-h-11 rounded-xl bg-kallo-btn text-kallo-btn-ink"
                    disabled={busy}
                  >
                    {t('approve')}
                  </Button>
                }
                title={t('approveTitle', { name: label })}
                description={t('approveNote')}
                confirmLabel={t('approve')}
                cancelLabel={t('cancel')}
                onConfirm={() => update({ action: 'approve', requestId })}
              />
              <Button
                variant="ghost"
                className="min-h-11"
                disabled={busy}
                onClick={() => update({ action: 'decline', requestId })}
              >
                {t('decline')}
              </Button>
            </div>
          </div>
        );
      })}
      <ConfirmDialog
        key={link.code}
        trigger={
          <Button
            variant="ghost"
            className="min-h-11 text-destructive"
            disabled={busy}
          >
            {t('revoke')}
          </Button>
        }
        title={t('revokeTitle')}
        description={t('revokeNote')}
        tone="destructive"
        confirmLabel={t('revoke')}
        cancelLabel={t('cancel')}
        onConfirm={() => update({ action: 'revoke', code: link.code })}
      />
    </div>
  );
}
