'use client';

import { UsersRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { usePremiumGuard } from '@/components/billing/premium-guard-provider';
import { Button } from '@/components/ui/button';
import { useGroupInvitation } from '@/hooks/social/circle/use-group-links';
import { Link } from '@/i18n/navigation';
import { ApiError } from '@/lib/core/errors/client';

export function GroupInvitation({
  code,
  viewerId,
}: {
  code: string;
  viewerId: string;
}) {
  const t = useTranslations('groups.groupLink');
  const { openPaywall } = usePremiumGuard();
  const { state, change } = useGroupInvitation(code, viewerId);
  const current = state.data;
  const unavailable =
    state.error instanceof ApiError && state.error.status === 404;
  if (state.isError)
    return (
      <>
        <h1 className="font-serif text-2xl">
          {unavailable ? t('expired') : t('loadError')}
        </h1>
        {!unavailable && (
          <Button disabled={state.isFetching} onClick={() => state.refetch()}>
            {t('retry')}
          </Button>
        )}
        <Link href="/circle" className="text-sm underline">
          {t('circle')}
        </Link>
      </>
    );
  if (!current)
    return (
      <div
        aria-busy="true"
        className="h-24 w-full animate-pulse rounded-xl bg-kallo-track"
      />
    );
  const busy = change.isPending || state.isFetching;
  const pending = current.status === 'pending';
  const declined = current.status === 'declined';
  const member = current.status === 'member';
  return (
    <>
      <div className="grid size-14 place-items-center rounded-full bg-kallo-track">
        <UsersRound className="size-6" aria-hidden="true" />
      </div>
      <div className="space-y-2">
        <p className="font-medium text-kallo-text-muted text-sm">
          {t('title')}
        </p>
        <h1 className="break-words font-serif text-2xl tracking-tight [overflow-wrap:anywhere]">
          {current.name}
        </h1>
      </div>
      <p
        aria-live="polite"
        className="text-kallo-text-muted text-sm leading-relaxed"
      >
        {member
          ? t('member')
          : pending
            ? t('pending')
            : declined
              ? t('refused')
              : t('requestNote')}
      </p>
      {member ? (
        <Button asChild>
          <Link href={`/circle/g/${current.groupId}`}>{t('openGroup')}</Link>
        </Button>
      ) : (
        <>
          {pending && (
            <Button disabled={busy} onClick={() => state.refetch()}>
              {t('refresh')}
            </Button>
          )}
          <Button
            disabled={busy}
            variant={pending ? 'ghost' : 'default'}
            onClick={() => {
              change.mutate(
                pending
                  ? { action: 'withdraw', requestId: current.requestId }
                  : { action: 'request' },
                {
                  onSuccess: () => toast.dismiss('group-request'),
                  onError: (error) => {
                    if (error instanceof ApiError && error.status === 402) {
                      openPaywall();
                      return;
                    }
                    console.error('Could not update group request', error);
                    toast.error(
                      t(
                        error instanceof ApiError && error.status === 409
                          ? 'atCapacity'
                          : 'writeError'
                      ),
                      { id: 'group-request' }
                    );
                  },
                }
              );
            }}
          >
            {pending ? t('withdraw') : declined ? t('askAgain') : t('request')}
          </Button>
        </>
      )}
      {!member && (
        <Link
          href="/circle"
          className="text-kallo-text-muted text-sm underline"
        >
          {t('circle')}
        </Link>
      )}
    </>
  );
}
