'use client';

import { Check, Copy } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { SettingsRow } from '@/components/settings/chrome/group';
import { useRegional } from '@/hooks/regional/use-regional';
import { useFriendLink } from '@/hooks/social/circle/use-invites';
import { shortInviteUrl } from '@/lib/app-links/open-app';
import { formatDay } from '@/lib/core/regional/regional';

export function InviteLinkRow() {
  const t = useTranslations('settings.identity');
  const invite = useTranslations('groups.invite');
  const regional = useRegional();
  const { data: link } = useFriendLink();
  const [copied, setCopied] = useState(false);

  if (!link) return null;
  const url = shortInviteUrl(link.code, window.location.origin);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success(t('linkCopied'));
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t('linkCopyError'));
    }
  };

  return (
    <SettingsRow
      label={t('inviteLabel')}
      description={invite('expires', {
        date: formatDay(regional, new Date(link.expiresAt)),
      })}
    >
      <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto sm:max-w-[60%]">
        <span className="min-w-0 flex-1 truncate text-[14px] text-kallo-text-muted">
          {url.replace(/^https?:\/\//, '')}
        </span>
        <button
          type="button"
          onClick={copy}
          aria-label={t('linkCopy')}
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-kallo-text-muted transition-colors hover:bg-kallo-hover hover:text-kallo-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-kallo-accent"
        >
          {copied ? (
            <Check className="size-icon-inline" aria-hidden="true" />
          ) : (
            <Copy className="size-icon-inline" aria-hidden="true" />
          )}
        </button>
      </div>
    </SettingsRow>
  );
}
