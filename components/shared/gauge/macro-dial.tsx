'use client';

import type { CSSProperties } from 'react';
import { GaugeDial } from '@/components/shared/gauge/gauge-dial';
import {
  gaugeMacroLines,
  readoutSize,
} from '@/components/shared/gauge/gauge-lines';
import {
  COMPOSITION_COLORS,
  COMPOSITION_ICONS,
  type CompositionKey,
} from '@/components/shared/nutrition/composition';
import { cn } from '@/lib/core/ui/cn';
import { gaugeMetaSize } from '@/lib/core/ui/gauge-figure-size';
import { LABEL_GAP, labelLineHeight } from '@/lib/core/ui/gauge-strip-metrics';

/**
 * One macro's dial: the same arc as the calorie dial, in that macro's pigment,
 * wearing its name.
 *
 * The glyph carries the identity. Pigment alone cannot separate three arcs this
 * small, and the beef / wheat / droplet set is already the app's macro
 * vocabulary on both platforms.
 *
 * Mirrors the `_MacroDial` inside
 * `apps/mobile-flutter/lib/shared/widgets/gauge/macro_dial_row.dart`.
 */
interface MacroDialProps {
  dialKey: CompositionKey;
  label: string;
  /** Grams eaten so far. */
  current: number;
  /** Grams the day is aiming at. */
  target: number;
  /** Sized by the strip from the room the surface gave it. */
  radius: number;
  /** The figure is a floor — a meal's unknown value was left out. */
  atLeast?: boolean;
}

export function MacroDial({
  dialKey,
  label,
  current,
  target,
  radius,
  atLeast = false,
}: MacroDialProps) {
  const color = COMPOSITION_COLORS[dialKey];
  const Icon = COMPOSITION_ICONS[dialKey];

  return (
    <div className="flex flex-col items-center">
      {/* The title sits ON the arc, not floating above it: the dial is drawn
          with no dead space over its stroke, so one tight gap binds them. */}
      <div
        className="flex items-center gap-1.5"
        style={{ height: labelLineHeight(radius) }}
      >
        <Icon
          aria-hidden="true"
          className="size-icon-small shrink-0"
          style={{ color }}
        />
        <span
          className={cn(
            readoutSize(false, label),
            'whitespace-nowrap font-medium font-sans-display text-kallo-text-muted uppercase tracking-[0.3px]'
          )}
          style={
            {
              '--line-size': `${gaugeMetaSize(radius)}px`,
              lineHeight: `${labelLineHeight(radius)}px`,
            } as CSSProperties
          }
        >
          {label}
        </span>
      </div>
      <div style={{ marginTop: LABEL_GAP }}>
        <GaugeDial
          fill={color}
          progress={target > 0 ? current / target : 0}
          radius={radius}
          {...gaugeMacroLines(
            {
              figure: `${atLeast ? '≥' : ''}${Math.round(current)}g`,
              target: `/${Math.round(target)}g`,
            },
            radius
          )}
        />
      </div>
    </div>
  );
}
