'use client';

import { useTranslations } from 'next-intl';
import type { ReadoutKind } from '@/components/shared/gauge/gauge-lines';
import { gaugeReadoutHeights } from '@/components/shared/gauge/gauge-lines';
import {
  COMPOSITION_COLORS,
  COMPOSITION_ICONS,
  COMPOSITION_KEYS,
} from '@/components/shared/nutrition/composition';
import { gaugePaths } from '@/lib/core/ui/gauge-arc-geometry';
import { gaugeMetaSize } from '@/lib/core/ui/gauge-figure-size';
import {
  GAUGE_LINE_GAP,
  gaugeReadoutLayout,
} from '@/lib/core/ui/gauge-readout-layout';
import {
  alignCentres,
  LABEL_GAP,
  labelLineHeight,
  STACK_GAP,
  type StripLayout,
} from '@/lib/core/ui/gauge-strip-metrics';

const LABEL_KEY = {
  protein: 'protein',
  carbohydrate: 'carbs',
  fat: 'fat',
} as const;

const LINE_WIDTHS: Record<ReadoutKind, number[]> = {
  calorie: [0.8, 0.7, 1.1],
  macro: [0.8, 0.7],
};

export function GaugeStripBones({ sizes }: { sizes: StripLayout }) {
  const t = useTranslations('dashboard');
  const { calorieRadius, macroRadius, gap, stacked } = sizes;
  const { calorieShift, macroShift } = alignCentres(sizes);

  const macros = COMPOSITION_KEYS.map((key) => {
    const Icon = COMPOSITION_ICONS[key];
    return (
      <div
        className="flex min-w-0 flex-col items-center"
        key={key}
        style={{
          width: macroRadius * 2,
          marginTop: stacked ? 0 : macroShift,
        }}
      >
        <div
          className="flex items-center gap-1.5"
          style={{ height: labelLineHeight(macroRadius) }}
        >
          <Icon
            aria-hidden="true"
            className="size-icon-small shrink-0"
            style={{ color: COMPOSITION_COLORS[key] }}
          />
          <span
            className="whitespace-nowrap font-medium font-sans-display text-kallo-text-muted uppercase tracking-[0.3px]"
            style={{ fontSize: gaugeMetaSize(macroRadius) }}
          >
            {t(LABEL_KEY[key])}
          </span>
        </div>
        <DialBone kind="macro" radius={macroRadius} />
      </div>
    );
  });

  const calorie = (
    <div
      className="min-w-0"
      style={{
        width: stacked
          ? `min(${calorieRadius * 2}px, 49.5%)`
          : calorieRadius * 2,
        marginTop: stacked ? 0 : calorieShift,
      }}
    >
      <DialBone kind="calorie" radius={calorieRadius} />
    </div>
  );

  if (!stacked) {
    return (
      <div
        className="flex w-full items-start justify-center [contain:inline-size]"
        style={{ gap }}
      >
        {calorie}
        {macros}
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col items-center [contain:inline-size]">
      {calorie}
      <div
        className="flex w-full items-start justify-center"
        style={{ gap, marginTop: STACK_GAP }}
      >
        {macros}
      </div>
    </div>
  );
}

function DialBone({ kind, radius }: { kind: ReadoutKind; radius: number }) {
  const heights = gaugeReadoutHeights(radius, kind);
  const layout = gaugeReadoutLayout(radius, heights);
  const lines = heights.map((height, index) => ({
    height,
    width: radius * LINE_WIDTHS[kind][index],
    top: heights
      .slice(0, index)
      .reduce((sum, above) => sum + above + GAUGE_LINE_GAP, layout.readoutTop),
  }));

  return (
    <svg
      aria-hidden="true"
      className="block w-full"
      data-testid="dial-bone"
      style={{ marginTop: kind === 'macro' ? LABEL_GAP : 0 }}
      viewBox={`0 0 ${radius * 2} ${layout.height}`}
    >
      <path
        d={
          gaugePaths({ x: radius, y: layout.arcTop + radius }, radius, 0)
            .remainder
        }
        fill="var(--kallo-track)"
      />
      <g className="late-bone" fill="var(--kallo-track)">
        {lines.map(({ height, width, top }) => (
          <rect
            height={height * 0.64}
            key={top}
            rx={height * 0.32}
            width={width}
            x={radius - width / 2}
            y={top + height * 0.18}
          />
        ))}
      </g>
    </svg>
  );
}
