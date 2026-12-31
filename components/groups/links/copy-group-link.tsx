'use client';

import { Copy } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useRef } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useRegional } from '@/hooks/regional/use-regional';
import type { LinkState } from '@/lib/api/contracts/social/group-links';
import { formatDatedDay, formatTime } from '@/lib/core/regional/regional';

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
  const regional = useRegional();
  const expires = new Date(link.expiresAt);
  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  const url = `${origin}/${locale}/join/${link.code}`;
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
          date: `${formatDatedDay(regional, expires)}, ${formatTime(regional, expires)}`,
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
