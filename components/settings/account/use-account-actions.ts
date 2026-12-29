'use client';

import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { useAsyncAction, useKeyedAction } from '@/hooks/ui/use-async-action';
import {
  deleteAccountAction,
  exportMyDataAction,
} from '@/lib/actions/identity/account';
import { clearComposerDrafts } from '@/lib/domain/logging/drafts/composer-drafts';
import { createClient } from '@/lib/infra/supabase/client';
import { signOutThisBrowser } from '@/lib/infra/supabase/sign-out';

export type DeleteProblem = 'unconfirmed' | 'checkFailed' | 'accountChanged';
type AccountCheck = 'same' | 'gone' | 'accountChanged' | 'checkFailed';

async function checkAccount(expectedUserId: string): Promise<AccountCheck> {
  try {
    const { data, error } = await createClient().auth.getUser();
    if (data.user) {
      return data.user.id === expectedUserId ? 'same' : 'accountChanged';
    }
    return error?.code === 'user_not_found' ? 'gone' : 'checkFailed';
  } catch (error) {
    console.error('Failed to check account before deletion:', error);
    return 'checkFailed';
  }
}

function leaveDeletedAccount() {
  try {
    clearComposerDrafts();
    document.cookie = 'NEXT_LOCALE=; Path=/; Max-Age=0; SameSite=Lax';
    window.location.assign('/');
  } catch (error) {
    console.error('Failed to leave after account deletion:', error);
  }
}

/**
 * The three account-level side effects — export, sign out, delete — as
 * `useAsyncAction`-backed handlers. Extracted from AccountPanel so the panel
 * stays presentational; behavior (server actions, cookie clearing, blob
 * download, redirect) is preserved verbatim.
 */
export function useAccountActions(expectedUserId: string) {
  const t = useTranslations('settings.account');
  const exportAction = useAsyncAction();
  const signOutAction = useAsyncAction();
  const deleteAction = useKeyedAction<'delete'>();
  const attemptedDelete = useRef(false);
  const [deleteProblem, setDeleteProblem] = useState<DeleteProblem | null>(
    null
  );

  const handleExport = () =>
    exportAction.run(
      async () => {
        const data = await exportMyDataAction({ expectedUserId });
        if ('error' in data) {
          toast.error(t('exportRateLimited'));
          return;
        }
        const blob = new Blob([JSON.stringify(data, null, 2)], {
          type: 'application/json',
        });
        const url = URL.createObjectURL(blob);
        const date = data.exportedAt.slice(0, 10);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `kallo-data-${date}.json`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(url);
      },
      { logLabel: 'Failed to export data:', errorMessage: t('exportError') }
    );

  const handleSignOut = () =>
    signOutAction.run(signOutThisBrowser, {
      logLabel: 'Failed to sign out:',
      errorMessage: t('signOutError'),
      keepPendingOnSuccess: true,
    });

  const handleDelete = async () => {
    let failure: DeleteProblem = 'unconfirmed';
    try {
      await deleteAction.run(
        'delete',
        async () => {
          setDeleteProblem(null);
          if (attemptedDelete.current) {
            const account = await checkAccount(expectedUserId);
            if (account === 'gone') return leaveDeletedAccount();
            if (account !== 'same') {
              failure = account;
              throw new Error(`account check: ${account}`);
            }
          }
          attemptedDelete.current = true;
          await deleteAccountAction({ expectedUserId });
          leaveDeletedAccount();
        },
        true
      );
    } catch (error) {
      console.error(
        'Failed to delete account:',
        error instanceof Error ? error.message : String(error)
      );
      setDeleteProblem(failure);
    }
  };

  return {
    exportPending: exportAction.pending,
    signOutPending: signOutAction.pending,
    deletePending: deleteAction.isLocked,
    deleteProblem,
    clearDeleteProblem: () => setDeleteProblem(null),
    handleExport,
    handleSignOut,
    handleDelete,
  };
}
