'use client';

import { motion, useReducedMotion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { AwaitingDayDialog } from '@/components/dashboard/heatmap-day/awaiting-day-dialog';
import {
  HeatmapDayTooltip,
  useHeatmapDayLabel,
} from '@/components/dashboard/heatmap-day/heatmap-day-label';
import {
  Tooltip,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useRegional } from '@/hooks/regional/use-regional';
import { formatWeekdayInitial } from '@/lib/core/regional/regional';
import type {
  HeatmapCell,
  HeatmapData,
  HeatmapRange,
} from '@/lib/core/types/dashboard';
import { cn } from '@/lib/core/ui/cn';
import { heatmapGridStyle } from '@/lib/domain/dashboard/heatmap-range';
import {
  HEATMAP_CELL_PAINTS,
  HEATMAP_CELL_RADIUS_CLASS,
  heatmapTierFor,
  heatmapTierPaint,
} from './heatmap-colors';
import { HeatmapLegend } from './heatmap-legend';
import { HeatmapMonthHeaderRow } from './heatmap-month-headers';

interface AdherenceHeatmapProps {
  data: HeatmapData;
  range: HeatmapRange;
  userId: string;
  /** Today's local day key — today can be reviewed but not yet confirmed. */
  todayDate: string;
}

/**
 * One CSS grid carries everything — the day-label gutter, the month headers,
 * the cells, and the legend — with `1fr` week columns, so the grid always
 * spans the card's width (sidebar collapsed or not) and the `aspect-square`
 * cells keep themselves square, sizing the rows. No measurement code.
 */
export function AdherenceHeatmap({
  data,
  range,
  userId,
  todayDate,
}: AdherenceHeatmapProps) {
  const t = useTranslations('dashboard.adherenceHeatmap');
  const regional = useRegional();
  const labelOf = useHeatmapDayLabel();
  // The open awaiting day. Kept after close so the dialog's exit animation
  // still has its content.
  const [awaitingCell, setAwaitingCell] = useState<HeatmapCell | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  // The cell the dialog opened from, where focus returns on close.
  const openerRef = useRef<HTMLButtonElement | null>(null);
  // The 'year' range stagger fires up to 371 cells. Honour the OS-level
  // reduced-motion preference so users with vestibular-motion sensitivity
  // don't get a wall of moving cells. They still see the final state.
  const prefersReducedMotion = useReducedMotion();

  const numWeeks = data.cells[0]?.length ?? 0;

  if (numWeeks === 0) return null;

  return (
    <TooltipProvider delayDuration={100}>
      <div className="flex h-full flex-col justify-center">
        <div className="grid w-full" style={heatmapGridStyle(range, numWeeks)}>
          {/* Row 1 — month headers, de-overlapped onto the columns they span. */}
          <HeatmapMonthHeaderRow headers={data.monthHeaders} />

          {/* Gutter — day labels, one per cell row. */}
          {data.cells.map((row, i) => (
            <div
              key={`lbl-${i}`}
              className="flex h-full items-center justify-end pr-1.5 font-medium text-kallo-text-muted text-xs"
              style={{ gridRow: i + 2, gridColumn: 1 }}
            >
              {formatWeekdayInitial(regional, row[0].date)}
            </div>
          ))}

          {/* Cells — square via aspect-ratio; their width (1fr) sizes the rows. */}
          {Array.from({ length: numWeeks }, (_, wi) =>
            data.cells.map((dayRow, di) => {
              const cell = dayRow[wi];
              const ratio = cell?.ratio ?? null;
              const isLogged = cell?.status === 'logged' && ratio !== null;
              const isCheat = isLogged && Boolean(cell?.hasCheatMeal);
              const isAwaiting = cell?.status === 'partial' && !cell.skipped;
              // Classify only; the APPEARANCE of each kind lives in
              // heatmap-colors.ts, where the legend reads the same records.
              const paint = isCheat
                ? HEATMAP_CELL_PAINTS.cheat
                : isLogged
                  ? heatmapTierPaint(heatmapTierFor(ratio))
                  : isAwaiting
                    ? HEATMAP_CELL_PAINTS.awaiting
                    : HEATMAP_CELL_PAINTS.empty;
              const isMuted =
                cell?.status === 'future' || cell?.status === 'outside';
              const isFocusable =
                (isLogged || cell?.status === 'partial') && !isMuted;
              const label = cell ? labelOf(cell) : null;
              const opensDialog = isAwaiting && !isMuted;

              return (
                <Tooltip key={`${di}-${wi}`}>
                  <TooltipTrigger asChild>
                    <motion.button
                      type="button"
                      aria-label={
                        label
                          ? `${label.heading}, ${label.status}`
                          : t('notLogged')
                      }
                      aria-disabled={!isFocusable}
                      tabIndex={isFocusable ? 0 : -1}
                      onClick={
                        opensDialog && cell
                          ? (event) => {
                              openerRef.current = event.currentTarget;
                              setAwaitingCell(cell);
                              setIsDialogOpen(true);
                            }
                          : undefined
                      }
                      initial={
                        prefersReducedMotion
                          ? false
                          : { opacity: 0, scale: 0.6 }
                      }
                      animate={{ opacity: 1, scale: 1 }}
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : {
                              duration: 0.16,
                              delay: wi * 0.01 + di * 0.005,
                            }
                      }
                      className={cn(
                        'relative aspect-square w-full transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-kallo-accent/60',
                        opensDialog ? 'cursor-pointer' : 'cursor-default',
                        HEATMAP_CELL_RADIUS_CLASS,
                        // The ring rides on the paint record, so the one
                        // actionable cell cannot grow or lose it on only one
                        // of the two surfaces that draw it.
                        paint.ringClass
                      )}
                      style={{
                        gridRow: di + 2,
                        gridColumn: wi + 2,
                        backgroundColor: paint.backgroundColor,
                        backgroundImage: paint.backgroundImage,
                      }}
                    ></motion.button>
                  </TooltipTrigger>
                  {label ? <HeatmapDayTooltip label={label} /> : null}
                </Tooltip>
              );
            })
          )}

          <HeatmapLegend numWeeks={numWeeks} />
        </div>
      </div>
      {awaitingCell ? (
        <AwaitingDayDialog
          open={isDialogOpen}
          onOpenChange={setIsDialogOpen}
          returnFocusRef={openerRef}
          userId={userId}
          date={awaitingCell.date}
          calories={awaitingCell.calories ?? 0}
          isToday={awaitingCell.date === todayDate}
        />
      ) : null}
    </TooltipProvider>
  );
}
