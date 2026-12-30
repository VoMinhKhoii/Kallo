'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useKeptRead } from '@/hooks/recovery/use-kept-read';
import { useWeightSummary } from '@/hooks/weight/use-weight-summary';
import { heatmapQueryOptions } from '@/lib/domain/dashboard/heatmap-query';
import {
  ARCHIVE_RANGE,
  PROGRESS_RANGE,
  progressHistory,
} from '@/lib/domain/dashboard/progress/progress';

function useProgressReads(
  range: typeof PROGRESS_RANGE | typeof ARCHIVE_RANGE,
  enabled: boolean
) {
  const weight = useWeightSummary(range, { enabled });
  const heatmap = useQuery({ ...heatmapQueryOptions(range), enabled });
  return {
    weight: useKeptRead(weight, range),
    heatmap: useKeptRead(heatmap, range),
    refresh: () => [
      weight.refetch({ cancelRefetch: false }),
      heatmap.refetch({ cancelRefetch: false }),
    ],
  };
}

export function useProgressHistory(todayDate: string) {
  const [requested, setRequested] = useState(false);
  const recent = useProgressReads(PROGRESS_RANGE, true);
  const { weight, heatmap } = recent;
  const ready = !!(weight.data && heatmap.data);
  const enabled = requested && ready;
  const older = useProgressReads(ARCHIVE_RANGE, enabled);
  const olderWeight = older.weight.data;
  const olderHeatmap = older.heatmap.data;
  const failed = enabled && (older.weight.failed || older.heatmap.failed);
  const history = useMemo(
    () =>
      progressHistory(
        todayDate,
        { weight: weight.data, heatmap: heatmap.data },
        ready && olderWeight && olderHeatmap
          ? { weight: olderWeight, heatmap: olderHeatmap }
          : undefined,
        failed
      ),
    [
      todayDate,
      weight.data,
      heatmap.data,
      ready,
      olderWeight,
      olderHeatmap,
      failed,
    ]
  );
  const checkForGap = ready && !requested && history.views.month.length === 1;
  useEffect(() => {
    if (!checkForGap) return;
    const timeout = setTimeout(() => setRequested(true), 1500);
    return () => clearTimeout(timeout);
  }, [checkForGap]);

  return {
    history,
    weight,
    heatmap,
    requestHistory: () => setRequested(true),
    archive: {
      failed,
      retrying: older.weight.retrying || older.heatmap.retrying,
      retry: () => {
        if (older.weight.failed) older.weight.retry();
        if (older.heatmap.failed) older.heatmap.retry();
      },
    },
    refresh: () => [...recent.refresh(), ...(enabled ? older.refresh() : [])],
  };
}
