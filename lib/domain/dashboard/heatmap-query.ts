import { queryOptions } from '@tanstack/react-query';
import type { HeatmapRange } from '@/lib/core/types/dashboard';
import { fetchCalorieAdherenceHeatmap } from './dashboard-client';

export function heatmapQueryOptions(range: HeatmapRange) {
  return queryOptions({
    queryKey: ['dashboard', 'heatmapData', range],
    queryFn: () =>
      fetchCalorieAdherenceHeatmap({
        range,
        timezoneOffset: new Date().getTimezoneOffset(),
      }),
    staleTime: 60_000,
  });
}
