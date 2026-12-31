'use client';

import { useTranslations } from 'next-intl';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { ScanMode } from '../view';

/** Add friend's segmented control (Add friend / Create group), as is. */
const TRIGGER =
  'flex-1 rounded-lg py-1.5 font-medium font-sans-display text-[13px] text-kallo-text-muted transition-colors data-[state=active]:text-kallo-text data-[state=active]:shadow-sm data-[state=active]:ring-1 data-[state=active]:ring-kallo-border';

export function ScanModeSwitch({
  mode,
  disabled = false,
  onChange,
}: {
  mode: ScanMode;
  disabled?: boolean;
  onChange: (mode: ScanMode) => void;
}) {
  const t = useTranslations('logging.scan');
  return (
    <Tabs
      value={mode}
      // Arrow keys move focus only: landing on a locked mode must not open
      // the paywall.
      activationMode="manual"
      onValueChange={(value) => onChange(value as ScanMode)}
    >
      <TabsList className="w-full rounded-xl bg-kallo-border/60 p-1">
        <TabsTrigger value="barcode" disabled={disabled} className={TRIGGER}>
          {t('modeBarcode')}
        </TabsTrigger>
        <TabsTrigger value="label" disabled={disabled} className={TRIGGER}>
          {t('modeLabel')}
        </TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
