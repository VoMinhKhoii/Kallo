'use client';

import { useCallback, useState } from 'react';

interface MeasuredSize {
  width: number;
  height: number;
}

function observeSize(
  node: HTMLElement | null,
  onSize: (size: MeasuredSize) => void
) {
  if (!node) return;
  const observer = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    if (width > 0) onSize({ width, height });
  });
  observer.observe(node);
  return () => observer.disconnect();
}

export function useDashboardMeasurements() {
  const [hasMeasuredProgress, setHasMeasuredProgress] = useState(false);
  const [heatmapSize, setHeatmapSize] = useState<MeasuredSize | null>(null);

  const progressContainerRef = useCallback(
    (node: HTMLElement | null) =>
      observeSize(node, () => setHasMeasuredProgress(true)),
    []
  );
  const heatmapContainerRef = useCallback(
    (node: HTMLElement | null) =>
      observeSize(node, ({ width, height }) => {
        if (height <= 0) return;
        setHeatmapSize((current) =>
          current?.width === width && current.height === height
            ? current
            : { width, height }
        );
      }),
    []
  );

  return {
    progressContainerRef,
    heatmapContainerRef,
    heatmapSize,
    hasMeasuredProgress,
    hasMeasuredHeatmap: heatmapSize !== null,
  };
}
