'use client';

import { useLayoutEffect } from 'react';
import { CircleError } from '@/components/groups/circle-error';
import { useCircleOutage } from './circle-outage-provider';

interface CircleOutageProps {
  isRetrying: boolean;
  onRetry: () => Promise<unknown>;
}

export function CircleOutage({ isRetrying, onRetry }: CircleOutageProps) {
  const { cover, retrying, retryAll } = useCircleOutage();
  useLayoutEffect(() => cover(), [cover]);

  return (
    <div
      data-circle-outage=""
      className="flex flex-[1_0_auto] flex-col justify-center"
    >
      <CircleError
        isRetrying={isRetrying || retrying}
        onRetry={() => retryAll(onRetry)}
      />
    </div>
  );
}
