'use client';

import { Copy } from 'lucide-react';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { useRef } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { LinkState } from '@/lib/api/contracts/social/group-links';

export function CopyGroupLink({
  link,
  busy,
}: {
  link: NonNullable<LinkState['link']>;
  busy: boolean;
}) {
  const t = useTranslations('groups.groupLink');
  const field = useRef<HTMLInputElement>(null);
  const locale = useLocale();
  const format = useFormatter();
  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  const url = `${origin}/${locale}/invite/g/${link.code}`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t('copied'), { id: 'group-link' });
    } catch {
      field.current?.select();
      toast.error(t('manualCopy'), { id: 'group-link' });
    }
  }
  return (
    <>
      <p className="text-kallo-text-muted">
        {t('expires', {
          date: format.dateTime(new Date(link.expiresAt), {
            dateStyle: 'medium',
            timeStyle: 'short',
          }),
        })}
      </p>
      <div className="flex items-center gap-2">
        <Input
          ref={field}
          readOnly
          aria-label={t('title')}
          value={url}
          onFocus={(e) => e.currentTarget.select()}
          className="h-11 min-w-0 rounded-xl border-kallo-border"
        />
        <Button
          size="icon"
          className="size-11 shrink-0 rounded-xl bg-kallo-btn text-kallo-btn-ink"
          disabled={busy}
          aria-label={t('copy')}
          onClick={copy}
        >
          <Copy />
        </Button>
      </div>
    </>
  );
}
