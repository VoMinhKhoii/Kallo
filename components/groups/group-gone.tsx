'use client';

import { useTranslations } from 'next-intl';
import { CircleFeedLink } from '@/components/groups/navigation/circle-feed-link';
import { SurfaceState } from '@/components/shared/surface-state/surface-state';
import { Button } from '@/components/ui/button';
import { CIRCLE_CAST } from '@/lib/brand/illustrations/casts/circle';

export function GroupGone() {
  const t = useTranslations('groups');

  return (
    <SurfaceState
      action={
        <Button asChild size="sm" variant="ink">
          <CircleFeedLink href="/circle">{t('thread.back')}</CircleFeedLink>
        </Button>
      }
      cast={CIRCLE_CAST}
      kind="empty"
      title={t('page.groupGone')}
    />
  );
}
