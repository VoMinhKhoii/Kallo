'use client';

import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import type { useProgressHistory } from '@/hooks/dashboard/use-progress-history';
import { useRegional } from '@/hooks/regional/use-regional';
import { cn } from '@/lib/core/ui/cn';
import type { ProgressView } from '@/lib/domain/dashboard/progress/progress';
import { ProgressCards } from './progress-cards';
import { PROGRESS_SECTION, ProgressPlaceholder } from './progress-frame';
import { ProgressNav } from './progress-nav';

interface ProgressProps {
  progress: ReturnType<typeof useProgressHistory>;
  userId: string;
  todayDate: string;
  dimmed: boolean;
}

export function Progress({
  progress,
  userId,
  todayDate,
  dimmed,
}: ProgressProps) {
  const t = useTranslations('dashboard');
  const { weekStart } = useRegional();
  const [view, setView] = useState<ProgressView>('month');
  const [positions, setPositions] = useState({ month: 0, ninetyDays: 0 });
  const touch = useRef<{ x: number; y: number } | null>(null);
  const { history, requestHistory, weight, heatmap } = progress;
  if (!weight.data && !heatmap.data && !weight.failed && !heatmap.failed)
    return <ProgressPlaceholder />;
  const page = history.page(view, positions[view], weekStart);
  const step = (by: number) => {
    if (by > 0 ? !page.hasEarlier : page.position === 0) return;
    requestHistory();
    setPositions({ ...positions, [view]: page.position + by });
  };

  return (
    <section
      aria-label={t('progress')}
      inert={dimmed}
      className={cn(
        PROGRESS_SECTION,
        'transition-[opacity,filter] duration-300',
        dimmed && 'opacity-50 saturate-[0.7]'
      )}
    >
      <ProgressNav
        page={page}
        onView={(next) => {
          if (next === view) return;
          requestHistory();
          setView(next);
        }}
        onStep={step}
      />
      <div
        className="grid min-h-[616px] touch-pan-y touch-pinch-zoom grid-cols-1 @[650px]:min-h-[356px]"
        onTouchStart={(event) => {
          const point = event.touches[0];
          touch.current =
            event.touches.length === 1 &&
            event.currentTarget.contains(event.target as Node) &&
            point.clientX > 20
              ? { x: point.clientX, y: point.clientY }
              : null;
        }}
        onTouchCancel={() => {
          touch.current = null;
        }}
        onTouchEnd={(event) => {
          const start = touch.current;
          touch.current = null;
          if (!start) return;
          const point = event.changedTouches[0];
          const dx = point.clientX - start.x;
          if (
            Math.abs(dx) > Math.max(48, Math.abs(point.clientY - start.y) * 1.5)
          )
            step(dx > 0 ? 1 : -1);
        }}
      >
        <ProgressCards
          key={`${view}-${page.first}`}
          page={page}
          userId={userId}
          progress={progress}
          todayDate={todayDate}
        />
      </div>
    </section>
  );
}
