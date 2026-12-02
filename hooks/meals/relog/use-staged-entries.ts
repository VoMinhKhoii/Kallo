'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  readStagedDraft,
  writeStagedDraft,
} from '@/lib/domain/logging/relog/draft';
import {
  buildMentionSegments,
  insertMention,
  type MentionSegment,
  type RelogMention,
  reconcileMentions,
  stripMentions,
} from '@/lib/domain/logging/relog/mentions';
import {
  RELOG_MAX_STAGED,
  type RelogCandidate,
  type SlashToken,
  sumStagedMacros,
  toStagedEntry,
} from '@/lib/domain/logging/relog/relog';

const DRAFT_DEBOUNCE_MS = 500;

export interface StagedEntriesApi {
  entries: RelogMention[];
  totals: ReturnType<typeof sumStagedMacros>;
  segments: MentionSegment[];
  add: (
    candidate: RelogCandidate,
    value: string,
    token: SlashToken
  ) => { value: string; caret: number } | null;
  remove: (stageId: string, value: string) => string;
  sync: (value: string) => void;
  consume: (value: string, stageIds?: readonly string[]) => string;
  restore: (value: string, entries: RelogMention[]) => void;
  isFull: boolean;
}

export function useStagedEntries(userId: string): StagedEntriesApi {
  const [entries, setEntries] = useState<RelogMention[]>(() =>
    readStagedDraft(userId).map((entry, index) => ({ ...entry, start: index }))
  );
  const [value, setValue] = useState('');

  useEffect(() => {
    const timer = setTimeout(
      () => writeStagedDraft(entries, userId),
      DRAFT_DEBOUNCE_MS
    );
    return () => clearTimeout(timer);
  }, [entries, userId]);

  useEffect(() => {
    const flush = () => writeStagedDraft(entries, userId);
    window.addEventListener('beforeunload', flush);
    return () => window.removeEventListener('beforeunload', flush);
  }, [entries, userId]);

  const sync = useCallback((next: string) => {
    setValue(next);
    setEntries((prev) => {
      const reconciled = reconcileMentions(next, prev);
      const unchanged =
        reconciled.length === prev.length &&
        reconciled.every((m, i) => m.start === prev[i].start);
      return unchanged ? prev : reconciled;
    });
  }, []);

  const add = useCallback(
    (candidate: RelogCandidate, current: string, token: SlashToken) => {
      if (entries.length >= RELOG_MAX_STAGED) return null;
      const inserted = insertMention(current, token, candidate.name);
      const entry = toStagedEntry(candidate, crypto.randomUUID());
      setEntries(
        reconcileMentions(inserted.value, [
          { ...entry, start: inserted.start },
          ...entries,
        ])
      );
      setValue(inserted.value);
      return { value: inserted.value, caret: inserted.caret };
    },
    [entries]
  );

  const remove = useCallback(
    (stageId: string, current: string) => {
      const target = entries.find((entry) => entry.stageId === stageId);
      if (!target) return current;
      const next = stripMentions(current, [target]);
      setEntries(
        reconcileMentions(
          next,
          entries.filter((entry) => entry.stageId !== stageId)
        )
      );
      setValue(next);
      return next;
    },
    [entries]
  );

  const consume = useCallback(
    (current: string, stageIds?: readonly string[]) => {
      const ids = stageIds ? new Set(stageIds) : null;
      const consumed = ids
        ? entries.filter((entry) => ids.has(entry.stageId))
        : entries;
      const kept = ids
        ? entries.filter((entry) => !ids.has(entry.stageId))
        : [];
      const next = stripMentions(current, consumed);
      const remaining = reconcileMentions(next, kept);
      setEntries(remaining);
      setValue(next);
      writeStagedDraft(remaining, userId);
      return next;
    },
    [entries, userId]
  );

  const restore = useCallback(
    (next: string, picks: RelogMention[]) => {
      const restored = reconcileMentions(next, picks);
      setEntries(restored);
      setValue(next);
      writeStagedDraft(restored, userId);
    },
    [userId]
  );

  const totals = useMemo(() => sumStagedMacros(entries), [entries]);
  const segments = useMemo(
    () => (entries.length > 0 ? buildMentionSegments(value, entries) : []),
    [value, entries]
  );

  return {
    entries,
    totals,
    segments,
    add,
    remove,
    sync,
    consume,
    restore,
    isFull: entries.length >= RELOG_MAX_STAGED,
  };
}
