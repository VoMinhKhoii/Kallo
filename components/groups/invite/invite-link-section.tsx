'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { ShareLink } from '@/components/groups/links/share-link';
import { InlineRetry } from '@/components/shared/inline-retry/inline-retry';
import { useMyProfile } from '@/hooks/profile/use-profile';
import { useFriendLink } from '@/hooks/social/circle/use-invites';
import { cn } from '@/lib/core/ui/cn';
import { InviteDisplayName } from './invite-field-editor';

export function InviteLinkSection() {
  const t = useTranslations('groups.invite');
  const profile = useMyProfile();
  const link = useFriendLink();
  const [failed, setFailed] = useState(false);
  if ((profile.isError || link.isError) && !failed) setFailed(true);

  if (!profile.data || !link.data) {
    return (
      <div
        className={cn(
          'flex min-h-[76px] items-center justify-center rounded-xl bg-kallo-track px-4 pt-2.5',
          !failed && 'motion-safe:animate-pulse'
        )}
      >
        {failed ? (
          <InlineRetry
            message={t('loadError')}
            isRetrying={profile.isFetching || link.isFetching}
            onRetry={() => {
              for (const query of [profile, link])
                if (!query.data && !query.isFetching)
                  void query.refetch({ cancelRefetch: false });
            }}
            className="-mb-0.5 font-sans-display leading-5"
          />
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-4 font-sans-display">
      <InviteDisplayName name={profile.data.displayName} />
      <div className="space-y-2">
        <p className="font-medium text-kallo-text text-sm">{t('yourLink')}</p>
        <ShareLink
          link={link.data}
          label={t('yourLink')}
          text={t('shareText')}
        />
      </div>
    </div>
  );
}
