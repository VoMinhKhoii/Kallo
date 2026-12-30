import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useRegional } from '@/hooks/regional/use-regional';
import {
  formatDay,
  formatMonthName,
  formatShortDay,
} from '@/lib/core/regional/regional';
import { cn } from '@/lib/core/ui/cn';
import type { ProgressPage } from '@/lib/domain/dashboard/progress/progress';
import type { DaySelection } from '../progress-figure';
import { moveFocus } from '../progress-focus';

interface PlotProps extends DaySelection {
  page: ProgressPage;
}

export function WeightPlot({ page, picked, onPick }: PlotProps) {
  const regional = useRegional();
  const t = useTranslations('dashboard');
  const { points, line, scale } = page.weight;
  const [focused, setFocused] = useState<string>();
  const [preview, setPreview] = useState<string>();
  const hovered = points.find((p) => p.date === preview);
  const cursor = hovered?.index ?? (picked ? page.dates.indexOf(picked) : null);
  const dot =
    cursor === null ? points.at(-1) : points.find((p) => p.index === cursor);
  const { low, high, ticks } = scale;
  const length = page.dates.length;
  const inset = 2.5;
  const x = (i: number) => inset + (i * (100 - 2 * inset)) / (length - 1);
  const y = (kg: number) => ((high - kg) * 100) / (high - low);
  const tab = points.find((p) => p.date === picked?.date) ?? points.at(-1);

  return (
    <div
      className={cn(
        'relative mt-7 mr-1 mb-9 flex-1 text-kallo-text-muted text-xs tabular-nums',
        points.length > 0 && 'ml-9'
      )}
      role={points.length ? 'group' : 'img'}
      aria-label={t(
        points.length ? 'weightChartAria' : 'progressView.weight.empty'
      )}
      onKeyDown={(event) => moveFocus(event)}
      onPointerLeave={() => setPreview(undefined)}
    >
      {ticks.map((kg) => (
        <div
          key={kg}
          className="absolute inset-x-0 h-px bg-kallo-border/70"
          style={{ top: `${y(kg)}%` }}
        >
          {points.length > 0 && (
            <span className="absolute top-0 right-full -translate-y-1/2 pr-3">
              {kg}
            </span>
          )}
        </div>
      ))}
      {points.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="rounded-lg bg-card px-3 py-2 text-center text-sm">
            {t('progressView.weight.empty')}
          </span>
        </div>
      )}
      {page.dates.map(({ date }, i) => {
        const day = Number(date.slice(-2));
        if (page.view === 'month' ? i % 7 !== 0 : !page.months.includes(i))
          return null;
        const label =
          page.view === 'month'
            ? day
            : formatMonthName(regional, Number(date.slice(5, 7)));
        return (
          <span
            key={date}
            className="absolute top-full mt-3 -translate-x-1/2"
            style={{ left: `clamp(8px, ${x(i)}%, 100% - 12px)` }}
          >
            {label}
          </span>
        );
      })}
      {line.length > 1 && (
        <svg
          className="absolute inset-0 size-full overflow-visible [clip-path:inset(-4px_-4px_-4px_0)]"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <polyline
            fill="none"
            stroke="var(--kallo-accent)"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            points={line.map((p) => `${x(p.index)},${y(p.kg)}`).join(' ')}
          />
        </svg>
      )}
      {cursor !== null && (
        <div
          className="absolute inset-y-0 w-px bg-kallo-text/25"
          style={{ left: `${x(cursor)}%` }}
        />
      )}
      {dot && (
        <span
          className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-kallo-accent ring-2 ring-card"
          style={{ left: `${x(dot.index)}%`, top: `${y(dot.kg)}%` }}
        />
      )}
      {points.map((point, i) => {
        const previous = points[i - 1];
        const next = points[i + 1];
        const left = previous ? x((previous.index + point.index) / 2) : 0;
        const right = next ? x((point.index + next.index) / 2) : 100;
        return (
          <button
            key={point.date}
            type="button"
            aria-label={`${formatDay(regional, point.date)}, ${point.kg.toFixed(1)} ${t('units.kg')}`}
            aria-pressed={point.date === picked?.date}
            tabIndex={point.date === (focused ?? tab?.date) ? 0 : -1}
            className="absolute inset-y-0 cursor-crosshair focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-kallo-accent"
            style={{ left: `${left}%`, width: `${right - left}%` }}
            onPointerEnter={(event) => {
              if (event.pointerType === 'mouse') setPreview(point.date);
            }}
            onFocus={(event) => {
              setFocused(point.date);
              if (event.currentTarget.matches(':focus-visible'))
                setPreview(point.date);
            }}
            onBlur={() => {
              setFocused(undefined);
              setPreview(undefined);
            }}
            onClick={() => {
              setPreview(undefined);
              onPick(point.date);
            }}
          />
        );
      })}
      {hovered && (
        <span
          aria-hidden
          className="pointer-events-none absolute rounded-lg bg-kallo-text px-2 py-1.5 whitespace-nowrap text-kallo-surface shadow-sm"
          style={{
            left: `clamp(60px, ${x(hovered.index)}%, 100% - 64px)`,
            top: `${y(hovered.kg)}%`,
            translate: y(hovered.kg) < 24 ? '-50% 12px' : '-50% -40px',
          }}
        >
          {formatShortDay(regional, hovered.date)} · {hovered.kg.toFixed(1)}{' '}
          {t('units.kg')}
        </span>
      )}
    </div>
  );
}
