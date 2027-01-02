'use client';

import { Check, Copy, Share } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useRegional } from '@/hooks/regional/use-regional';
import type { InviteLink } from '@/lib/api/contracts/social/invites';
import { shortInviteUrl } from '@/lib/app-links/open-app';
import { formatDatedDay, formatTime } from '@/lib/core/regional/regional';
import { type CopyHint, copyHintFor } from '../invite/copy-hint';

export function ShareLink({
  link,
  label,
  text,
}: {
  link: InviteLink;
  label: string;
  text: string;
}) {
  const t = useTranslations('groups.invite');
  const regional = useRegional();
  const noteId = useId();
  const field = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);
  const [copyHint, setCopyHint] = useState<CopyHint | null>(null);
  const expires = new Date(link.expiresAt);
  const url = shortInviteUrl(
    link.code,
    typeof window === 'undefined' ? undefined : window.location.origin
  );
  const canShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const copyIcon = copied ? <Check /> : <Copy />;
  const copyLabel = copied ? t('copied') : t('copy');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopyHint(null);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
      setCopyHint(copyHintFor(window));
      field.current?.focus();
      field.current?.select();
    }
  };

  const share = async () => {
    try {
      await navigator.share({ text, url });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError'))
        toast.error(t('shareError'));
    }
  };

  return (
    <div className="space-y-2 font-sans-display">
      <div className="flex items-stretch gap-1.5">
        <Input
          ref={field}
          readOnly
          value={url.replace(/^https?:\/\//, '')}
          onFocus={(event) => event.currentTarget.select()}
          aria-label={label}
          aria-describedby={noteId}
          className="h-11 min-w-0 flex-1 rounded-xl border-kallo-border bg-card text-kallo-text text-sm"
        />
        {canShare && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11 rounded-xl text-kallo-text-muted hover:bg-kallo-hover"
            onClick={copy}
            aria-label={copyLabel}
          >
            {copyIcon}
          </Button>
        )}
      </div>
      <p
        id={noteId}
        aria-live="polite"
        className={
          copyHint ? 'text-kallo-text text-xs' : 'text-kallo-text-muted text-xs'
        }
      >
        {copyHint
          ? t(copyHint)
          : t('expires', {
              date: `${formatDatedDay(regional, expires)}, ${formatTime(regional, expires)}`,
            })}
      </p>
      <Button
        type="button"
        className="mt-1.5 h-11 w-full rounded-xl bg-kallo-btn text-kallo-btn-ink hover:bg-kallo-btn/90"
        onClick={canShare ? share : copy}
      >
        {canShare ? <Share /> : copyIcon}
        {canShare ? t('shareLink') : copyLabel}
      </Button>
    </div>
  );
}
