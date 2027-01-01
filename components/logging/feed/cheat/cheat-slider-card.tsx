'use client';

import { PartyPopper } from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { TurnHeader } from '@/components/logging/feed/turn/turn-header';
import { Badge } from '@/components/ui/badge';
import { useRegional } from '@/hooks/regional/use-regional';
import { formatTime } from '@/lib/core/regional/regional';
import type {
  CheatSliderLevels,
  CheatSliderSpec,
} from '@/lib/core/types/cheat';
import { cn } from '@/lib/core/ui/cn';
import {
  defaultLevels,
  resolveSliderNutrition,
} from '@/lib/domain/cheat/slider-nutrition';

import { CheatSliderRow } from './cheat-slider-row';

interface CheatSliderFormProps {
  spec: CheatSliderSpec;
  confirmation: 'idle' | 'saving' | 'locked';
  onConfirm?: (levels: CheatSliderLevels) => void;
  onClarify?: (answer: string) => void;
}

export function CheatSliderCard({
  userInput,
  timestamp,
  ...props
}: CheatSliderFormProps & { userInput?: string; timestamp: Date }) {
  const regional = useRegional();
  return (
    <CheatSliderForm
      {...props}
      turn={{ timeLabel: formatTime(regional, timestamp), message: userInput }}
    />
  );
}

export function CheatSliderForm({
  spec,
  turn,
  confirmation,
  onConfirm,
  onClarify,
}: CheatSliderFormProps & { turn?: { timeLabel: string; message?: string } }) {
  const t = useTranslations('logging.cheatSliders');
  const userInput = turn?.message;
  const [levels, setLevels] = useState<CheatSliderLevels>(() =>
    defaultLevels(spec)
  );

  const resolved = useMemo(
    () => resolveSliderNutrition(spec, levels),
    [spec, levels]
  );

  const header = turn && <TurnHeader {...turn} />;

  // Vague-input fallback: a single clarifying question instead of sliders.
  if (spec.clarifyingQuestion) {
    const q = spec.clarifyingQuestion;
    return (
      <motion.article
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="relative"
      >
        {header}
        <div className="rounded-[22px] bg-card px-4 py-3 [overflow-wrap:anywhere]">
          {userInput && (
            <p className="mb-3 font-sans-display text-base text-kallo-text leading-[1.45]">
              {userInput}
            </p>
          )}
          <p className="mb-3 font-sans-display text-kallo-text text-sm desk:text-base">
            {q.prompt}
          </p>
          {q.options && q.options.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {q.options.map((option) => (
                <button
                  key={option}
                  type="button"
                  disabled={confirmation !== 'idle'}
                  onClick={() => onClarify?.(option)}
                  className="rounded-full border border-kallo-border/60 px-3 py-1.5 font-sans-display text-kallo-text text-sm transition-colors hover:border-kallo-accent/60 hover:bg-kallo-hover/40 disabled:opacity-50"
                >
                  {option}
                </button>
              ))}
            </div>
          )}
        </div>
      </motion.article>
    );
  }

  return (
    <motion.article
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className={cn('relative', !turn && 'flex min-h-0 flex-col')}
    >
      {header}
      <div
        className={cn(
          'rounded-[22px] bg-card px-4 py-3 [overflow-wrap:anywhere]',
          !turn && 'min-h-0 overflow-y-auto overscroll-contain'
        )}
      >
        {header && (
          <div className="mb-3 flex items-start justify-between gap-3">
            {userInput && (
              <p className="font-sans-display text-base text-kallo-text leading-[1.45]">
                {userInput}
              </p>
            )}
            <Badge className="shrink-0 gap-1 border-transparent bg-kallo-accent/15 font-sans-display text-kallo-text">
              <PartyPopper className="size-icon-micro" />
              {t('badge')}
            </Badge>
          </div>
        )}
        <div className="mb-4 flex flex-wrap items-baseline gap-x-4 gap-y-1 font-sans-display">
          <span className="font-medium text-base text-kallo-text">
            ≈ {resolved.caloriesKcal} {t('kcal')}
          </span>
          <span className="text-kallo-text-muted text-sm">
            P {Math.round(resolved.proteinG)}g · C{' '}
            {Math.round(resolved.carbohydrateG)}g · F{' '}
            {Math.round(resolved.fatG)}g
            {resolved.alcoholG > 0
              ? ` · ${t('alcohol')} ${Math.round(resolved.alcoholG)}g`
              : ''}
          </span>
        </div>

        {/* Sliders */}
        <div className="flex flex-col gap-4">
          {spec.sliders.map((slider) => (
            <CheatSliderRow
              key={slider.key}
              slider={slider}
              level={levels[slider.key] ?? slider.defaultLevel}
              onChange={(level) =>
                setLevels((prev) => ({ ...prev, [slider.key]: level }))
              }
            />
          ))}
        </div>
      </div>

      <button
        type="button"
        disabled={confirmation !== 'idle'}
        aria-busy={confirmation === 'saving'}
        onClick={() => onConfirm?.(levels)}
        className={cn(
          'mt-2 w-full rounded-xl bg-kallo-btn py-2.5 font-medium font-sans-display text-kallo-btn-ink text-sm transition-colors hover:bg-kallo-btn-hover disabled:opacity-50',
          !turn && 'shrink-0 rounded-full'
        )}
      >
        {t('confirm')}
      </button>
    </motion.article>
  );
}
