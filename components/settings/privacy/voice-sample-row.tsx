'use client';

import { Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { SettingsRow } from '@/components/settings/chrome/group';
import { RowButton } from '@/components/settings/chrome/row-button';
import { ConfirmDialog } from '@/components/shared/confirm-dialog/confirm-dialog';
import { removeVoiceSample } from '@/lib/domain/privacy/voice-client';

export function VoiceSampleRow({ userId }: { userId: string }) {
  const t = useTranslations('logging.voice');
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  const remove = async () => {
    setPending(true);
    try {
      await removeVoiceSample(userId);
      toast.success(t('removed'));
      setOpen(false);
    } catch {
      console.error('[voice] sample removal failed');
      toast.error(t('removeFailed'));
    } finally {
      setPending(false);
    }
  };

  return (
    <SettingsRow label={t('sampleTitle')} description={t('sampleHint')}>
      <RowButton
        pending={pending}
        onClick={() => setOpen(true)}
        icon={<Trash2 className="size-icon-small" />}
      >
        {t('remove')}
      </RowButton>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t('confirm')}
        description={t('sampleHint')}
        confirmLabel={t('remove')}
        cancelLabel={t('cancel')}
        tone="destructive"
        pending={pending}
        onConfirm={(event) => {
          event.preventDefault();
          void remove();
        }}
      />
    </SettingsRow>
  );
}
