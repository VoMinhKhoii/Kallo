'use client';

import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { PremiumChip } from '@/components/billing/premium-chip';
import { usePremiumGuard } from '@/components/billing/premium-guard-provider';
import { Popover } from '@/components/ui/popover';
import { useResetOnReveal } from '@/hooks/ui/use-reset-on-reveal';
import type { CheatIntensity } from '@/lib/core/types/cheat';
import { cn } from '@/lib/core/ui/cn';
import { type InputMode, MODE_FEATURE } from '@/lib/domain/logging/types';
import { ComposerMenu } from './composer-menu';
import { MODE_ICONS, ModeButtons } from './mode-buttons';

const INTENSITIES: CheatIntensity[] = ['light', 'medium', 'heavy'];
const MODES = ['normal', 'cheat', 'manual', 'barcode'] as const;
const ROW =
  'flex w-full items-center gap-3 rounded-[26px] px-3 py-2 text-left text-base text-kallo-text outline-hidden transition-colors duration-100 hover:bg-kallo-hover motion-reduce:transition-none focus-visible:bg-kallo-hover data-highlighted:bg-kallo-hover';

interface ModePickerProps {
  mode: InputMode;
  intensity: CheatIntensity;
  expanded: boolean;
  disabled?: boolean;
  onChangeMode: (mode: InputMode) => void;
  onChangeIntensity?: (intensity: CheatIntensity) => void;
  onScan?: () => void;
}

export function ModePicker({
  mode,
  intensity,
  expanded,
  disabled,
  onChangeMode,
  onChangeIntensity,
  onScan,
}: ModePickerProps) {
  const t = useTranslations('logging');
  const common = useTranslations('common');
  const { locked, requirePremium } = usePremiumGuard();
  const [source, setSource] = useState<HTMLButtonElement | null>(null);
  const [levels, setLevels] = useState(false);
  const id = useId();
  const title = t('modePicker.ariaLabel');
  const close = () => setSource(null);
  useResetOnReveal(close);
  if (disabled && source) close();

  function pick(next: (typeof MODES)[number], choice?: CheatIntensity) {
    const feature = next !== 'barcode' && MODE_FEATURE[next];
    if (feature && !requirePremium(feature)) return;
    if (next === 'cheat' && !choice) {
      setLevels(true);
      return;
    }
    close();
    if (next === 'barcode') return onScan?.();
    if (choice) onChangeIntensity?.(choice);
    onChangeMode(next);
  }

  return (
    <Popover open={Boolean(source)} onOpenChange={close}>
      <ModeButtons
        mode={mode}
        intensity={intensity}
        expanded={expanded}
        disabled={disabled}
        id={id}
        open={Boolean(source)}
        onOpen={(button) => {
          setLevels(false);
          setSource(button);
        }}
      />
      {source &&
        createPortal(
          <button
            type="button"
            tabIndex={-1}
            aria-label={common('close')}
            className="fixed inset-0 z-40 touch-none"
            onMouseDown={(event) => event.preventDefault()}
            onClick={close}
          />,
          source.ownerDocument.body
        )}
      <ComposerMenu
        id={id}
        title={levels ? t('cheatIntensity.label') : title}
        source={source}
        levels={levels}
        onBack={() => setLevels(false)}
        onClose={close}
      >
        {levels ? (
          <>
            <button
              type="button"
              role="menuitem"
              aria-label={`${common('back')}, ${t('cheatIntensity.label')}`}
              onClick={() => setLevels(false)}
              className={cn(ROW, 'min-h-13 gap-2 pl-2 font-semibold')}
            >
              <ChevronLeft aria-hidden className="size-icon-primary shrink-0" />
              {t('cheatIntensity.label')}
            </button>
            <div className="mx-3 my-1.5 h-px bg-kallo-border" />
            {INTENSITIES.map((choice) => {
              const checked = mode === 'cheat' && intensity === choice;
              return (
                <button
                  type="button"
                  role="menuitemradio"
                  key={choice}
                  aria-checked={checked}
                  onClick={() => pick('cheat', choice)}
                  className={cn(ROW, 'min-h-13')}
                >
                  <span className="flex-1">
                    {t(`cheatIntensity.${choice}`)}
                  </span>
                  {locked(MODE_FEATURE.cheat) && <PremiumChip />}
                  {checked && (
                    <Check aria-hidden className="size-icon-primary" />
                  )}
                </button>
              );
            })}
          </>
        ) : (
          MODES.map((next) => {
            if (next === 'barcode' && !onScan) return null;
            const ModeIcon = MODE_ICONS[next];
            const feature = next !== 'barcode' && MODE_FEATURE[next];
            const gated = feature && locked(feature);
            const checked = mode === next;
            return (
              <button
                type="button"
                key={next}
                role={next === 'barcode' ? 'menuitem' : 'menuitemradio'}
                aria-checked={next === 'barcode' ? undefined : checked}
                aria-haspopup={next === 'cheat' && !gated ? 'menu' : undefined}
                onClick={() => pick(next)}
                className={cn(ROW, 'min-h-16')}
              >
                <ModeIcon aria-hidden className="size-icon-touch shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="flex-1">{t(`mode.${next}`)}</span>
                    {gated && <PremiumChip />}
                    {checked ? (
                      <Check aria-hidden className="size-icon-primary" />
                    ) : (
                      next === 'cheat' &&
                      !gated && (
                        <ChevronRight
                          aria-hidden
                          className="size-icon-action text-kallo-text-muted"
                        />
                      )
                    )}
                  </span>
                  <span className="block text-kallo-text-muted text-sm">
                    {t(`mode.${next}Description`)}
                  </span>
                </span>
              </button>
            );
          })
        )}
      </ComposerMenu>
    </Popover>
  );
}
