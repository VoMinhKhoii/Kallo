'use client';

import { useQuery } from '@tanstack/react-query';
import {
  type EntitlementsResponse,
  entitlementsKeys,
  fetchEntitlements,
} from '@/lib/domain/billing/entitlements-client';

export function useEntitlements(userId: string | null) {
  return useQuery<EntitlementsResponse>({
    queryKey: userId ? entitlementsKeys.user(userId) : entitlementsKeys.all,
    queryFn: () => fetchEntitlements(userId as string),
    enabled: userId !== null,
    staleTime: 30 * 1000,
  });
}
