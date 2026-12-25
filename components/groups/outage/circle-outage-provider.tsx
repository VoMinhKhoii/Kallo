'use client';

import { type Query, useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  chatGroupsKeys,
  friendsFeedReadMarkerKeys,
  friendsThreadFeedKeys,
  mealShareInvitesKeys,
  profileKeys,
  shareThreadKeys,
} from '@/lib/domain/social/query-keys';

type Read = () => Promise<unknown>;

interface CircleOutageState {
  quiet: boolean;
  retrying: boolean;
  cover: () => () => void;
  retryAll: (pageRead: Read) => void;
}

const uncovered: CircleOutageState = {
  quiet: false,
  retrying: false,
  cover: () => () => undefined,
  retryAll: (pageRead) => void pageRead(),
};

const CircleOutageContext = createContext<CircleOutageState>(uncovered);

const CIRCLE_READS: ReadonlySet<unknown> = new Set(
  [
    chatGroupsKeys.all,
    friendsFeedReadMarkerKeys.all,
    friendsThreadFeedKeys.all,
    mealShareInvitesKeys.all,
    profileKeys.mine,
    shareThreadKeys.all,
  ].map(([root]) => root)
);

function isFailedCircleRead(query: Query): boolean {
  const { status, errorUpdateCount } = query.state;
  return (
    CIRCLE_READS.has(query.queryKey[0]) &&
    (status === 'error' || (status === 'pending' && errorUpdateCount > 0))
  );
}

export function useCircleOutage(): CircleOutageState {
  return useContext(CircleOutageContext);
}

export function CircleOutageProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [covers, setCovers] = useState(0);
  const [retrying, setRetrying] = useState(false);
  const inFlight = useRef(false);

  const cover = useCallback(() => {
    setCovers((count) => count + 1);
    return () => setCovers((count) => count - 1);
  }, []);

  const retryAll = useCallback(
    async (pageRead: Read) => {
      if (inFlight.current) return;
      inFlight.current = true;
      setRetrying(true);
      await Promise.allSettled([
        queryClient.refetchQueries(
          { type: 'active', predicate: isFailedCircleRead },
          { cancelRefetch: false }
        ),
        pageRead(),
      ]);
      inFlight.current = false;
      setRetrying(false);
    },
    [queryClient]
  );

  const value = useMemo(
    () => ({ quiet: covers > 0 || retrying, retrying, cover, retryAll }),
    [covers, retrying, cover, retryAll]
  );

  return (
    <CircleOutageContext.Provider value={value}>
      {children}
    </CircleOutageContext.Provider>
  );
}
