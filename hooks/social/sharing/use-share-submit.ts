'use client';

import type { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import type {
  ShareDraft,
  ShareMealRequest,
} from '@/hooks/social/sharing/use-share-draft';
import { deferredUndo } from '@/lib/core/ui/undo-toast';

export function useShareSubmit({
  draft,
  canShare,
  mealId,
  mode,
  share,
  t,
  onDone,
}: {
  draft: ShareDraft;
  canShare: boolean;
  mealId: string;
  mode: 'whole' | 'split';
  share: {
    mutate: (vars: ShareMealRequest, opts?: { onError?: () => void }) => void;
  };
  t: ReturnType<typeof useTranslations>;
  onDone: () => void;
}) {
  return () => {
    const count = draft.seated.length;
    if (count === 0 || !canShare) {
      return;
    }
    const isSplit = mode === 'split';
    const request = draft.submission(mealId, isSplit);

    const send = () =>
      share.mutate(request, {
        onError: () =>
          toast.error(t('error'), {
            action: { label: t('retry'), onClick: send },
          }),
      });

    toast(t('sharing', { count }), deferredUndo(t('undo'), send));
    onDone();
  };
}
