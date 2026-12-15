'use client';
import { Check, Copy, Pencil, Share } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface ShareInviteLinkProps {
  handle: string;
  onEdit: () => void;
}

export function ShareInviteLink({ handle, onEdit }: ShareInviteLinkProps) {
  const t = useTranslations('groups.invite');
  const locale = useLocale();
  const [copied, setCopied] = useState(false);

  const canShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  const inviteLink = `${origin}/${locale}/invite/${handle}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t('linkCopyError'));
    }
  };

  const share = async () => {
    try {
      await navigator.share({ url: inviteLink });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError'))
        toast.error(t('shareError'));
    }
  };

  return (
    <div className="space-y-2">
      <p className="font-medium text-kallo-text text-sm">{t('yourLink')}</p>
      <div className="flex items-stretch gap-1.5">
        <Input
          readOnly
          value={inviteLink}
          onFocus={(event) => event.currentTarget.select()}
          aria-label={t('yourLink')}
          className="h-11 min-w-0 flex-1 truncate rounded-xl border-kallo-border bg-card font-sans-display text-kallo-text text-sm"
        />

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-11 rounded-xl text-kallo-text-muted hover:bg-kallo-hover"
          onClick={onEdit}
          aria-label={t('editLink')}
        >
          <Pencil />
        </Button>
        {canShare && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11 rounded-xl text-kallo-text-muted hover:bg-kallo-hover"
            onClick={copy}
            aria-label={copied ? t('copied') : t('copy')}
          >
            {copied ? <Check /> : <Copy />}
          </Button>
        )}
      </div>
      <p className="text-kallo-text-muted text-xs">{t('hint')}</p>
      <Button
        type="button"
        className="mt-1.5 h-11 w-full rounded-xl bg-kallo-btn text-kallo-btn-ink hover:bg-kallo-btn/90"
        onClick={canShare ? share : copy}
      >
        {canShare ? (
          <>
            <Share />
            {t('shareLink')}
          </>
        ) : copied ? (
          <>
            <Check />
            {t('copied')}
          </>
        ) : (
          <>
            <Copy />
            {t('copy')}
          </>
        )}
      </Button>
    </div>
  );
}
