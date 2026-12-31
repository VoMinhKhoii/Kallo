import { Bone } from '@/components/shared/placeholder/bones';
import type { HeatmapRange } from '@/lib/core/types/dashboard';
import { cn } from '@/lib/core/ui/cn';
import {
  heatmapGridStyle,
  heatmapWeekCount,
} from '@/lib/domain/dashboard/heatmap-range';
import { HEATMAP_CELL_RADIUS_CLASS } from './heatmap-colors';
import { HeatmapLegend } from './heatmap-legend';

/**
 * The heatmap before its data: the same grid as the real one (week columns,
 * square cells, a month row, the legend), so the card keeps its height when
 * the cells arrive instead of reserving a fixed minimum.
 */
export function HeatmapSkeleton({ range }: { range: HeatmapRange }) {
  const weeks = heatmapWeekCount(range);

  return (
    <div className="flex h-full flex-col justify-center" aria-hidden="true">
      <div className="grid w-full" style={heatmapGridStyle(range, weeks)}>
        <div className="pb-1" style={{ gridRow: 1, gridColumn: '2 / span 3' }}>
          <Bone className="h-4 w-full" />
        </div>
        {Array.from({ length: weeks * 7 }, (_, i) => (
          <Bone
            key={i}
            className={cn('aspect-square w-full', HEATMAP_CELL_RADIUS_CLASS)}
            style={{ gridRow: (i % 7) + 2, gridColumn: Math.floor(i / 7) + 2 }}
          />
        ))}
        <HeatmapLegend numWeeks={weeks} />
      </div>
    </div>
  );
}
