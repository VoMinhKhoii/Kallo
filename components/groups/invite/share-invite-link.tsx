'use client';
import { Check, Copy, Pencil, Share } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useId, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/core/ui/cn';
import { type CopyHint, copyHintFor } from './copy-hint';

interface ShareInviteLinkProps {
  handle: string;
  onEdit: () => void;
}

export function ShareInviteLink({ handle, onEdit }: ShareInviteLinkProps) {
  const t = useTranslations('groups.invite');
  const locale = useLocale();
  const hintId = useId();
  const linkRef = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);
  const [copyHint, setCopyHint] = useState<CopyHint | null>(null);

  const copyIcon = copied ? <Check /> : <Copy />;
  const copyLabel = copied ? t('copied') : t('copy');
  const canShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  const inviteLink = `${origin}/${locale}/invite/${handle}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopyHint(null);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
      setCopyHint(copyHintFor(window));
      const field = linkRef.current;
      field?.focus();
      field?.setSelectionRange(0, field.value.length);
    }
  };

  const share = async () => {
    try {
      await navigator.share({ text: t('shareText'), url: inviteLink });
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
          ref={linkRef}
          readOnly
          value={inviteLink}
          onFocus={(event) => event.currentTarget.select()}
          aria-label={t('yourLink')}
          aria-describedby={hintId}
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
            aria-label={copyLabel}
          >
            {copyIcon}
          </Button>
        )}
      </div>
      <p
        id={hintId}
        aria-live="polite"
        className={cn(
          'text-xs',
          copyHint ? 'text-kallo-text' : 'text-kallo-text-muted'
        )}
      >
        {copyHint ? t(copyHint) : t('hint')}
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
