'use client';

import type { UseQueryResult } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiError } from '@/lib/core/errors/client';

type AccessQuery = Pick<
  UseQueryResult,
  'error' | 'failureCount' | 'failureReason' | 'fetchStatus' | 'isSuccess'
>;

function refusesAccess(error: unknown): boolean {
  return (
    error instanceof ApiError && (error.status === 403 || error.status === 404)
  );
}

export function useGroupAccessLost(query: AccessQuery): boolean {
  const [lost, setLost] = useState(false);
  const refused =
    refusesAccess(query.error) || refusesAccess(query.failureReason);
  const fetchedCleanly =
    query.isSuccess && query.failureCount === 0 && query.fetchStatus === 'idle';

  if (refused && !lost) setLost(true);
  if (lost && !refused && fetchedCleanly) setLost(false);

  return refused || lost;
}
