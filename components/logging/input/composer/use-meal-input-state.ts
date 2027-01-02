'use client';

import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { isComposingKey } from '@/lib/core/ui/input-composition';
import { MEAL_TEXT_MAX_LENGTH } from '@/lib/core/validation/meal';
import {
  createEmptyRow,
  hasCompleteRow,
  type ManualMealRow,
} from '@/lib/domain/logging/manual-logging';
import {
  autoResize,
  DRAFT_DEBOUNCE_MS,
  hasMeaningfulText,
  readDraft,
  readManualRowsDraft,
  writeDraft,
  writeManualRowsDraft,
} from '@/lib/domain/logging/meal-input-draft';
import type { MealInputHandle } from '@/lib/domain/logging/meal-input-handle';
import type { InputMode } from '@/lib/domain/logging/types';
import { track } from '@/lib/infra/telemetry/analytics/track';

interface UseMealInputStateOptions {
  draftOwner?: string;
  initialText?: string;
  selectedDate?: string;
  /** Manual mode swaps the textarea for ingredient rows, so `clear()` and the
   *  rows draft only act while it is on. */
  isManual: boolean;
  disabled?: boolean;
  hasExternalContent?: boolean;
  onSubmit: () => void;
  selectMode: (mode: InputMode) => void;
  onTextareaSync?: () => void;
  onTextareaKeyDown?: (
    event: React.KeyboardEvent<HTMLTextAreaElement>
  ) => boolean;
}

export function useMealInputState(
  ref: React.ForwardedRef<MealInputHandle>,
  {
    draftOwner: userId,
    initialText,
    selectedDate,
    isManual,
    disabled,
    hasExternalContent,
    onSubmit,
    selectMode,
    onTextareaSync,
    onTextareaKeyDown,
  }: UseMealInputStateOptions
) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const voiceDraft = useRef(false);
  const manualSearchRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(null);
  const [text, setText] = useState(() =>
    userId ? readDraft(userId, selectedDate) : (initialText ?? '')
  );
  const [manualRows, setManualRows] = useState<ManualMealRow[]>(() =>
    userId ? readManualRowsDraft(userId) : [createEmptyRow(crypto.randomUUID())]
  );
  const manualRowsRef = useRef(manualRows);
  manualRowsRef.current = manualRows;
  // The manual meal's optional name — not drafted: it is a few words, and a
  // stale name surviving into tomorrow's meal would mislabel it.
  const [manualName, setManualName] = useState('');
  const manualNameRef = useRef(manualName);
  manualNameRef.current = manualName;
  const selectModeRef = useRef(selectMode);
  selectModeRef.current = selectMode;

  const updateText = useCallback(
    (text: string, caret?: number) => {
      voiceDraft.current = false;
      const el = textareaRef.current;
      if (el) {
        el.value = text;
        if (caret !== undefined) el.setSelectionRange(caret, caret);
        autoResize(el);
      }
      setText(text);
      if (userId) writeDraft(text, userId, selectedDate);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = null;
    },
    [userId, selectedDate]
  );

  useImperativeHandle(
    ref,
    () => ({
      getText: () => textareaRef.current?.value ?? text,
      getManualRows: () => manualRowsRef.current,
      getManualName: () => manualNameRef.current,
      clear: () => {
        if (isManual) {
          setManualRows([createEmptyRow(crypto.randomUUID())]);
          setManualName('');
          if (userId) writeManualRowsDraft([], userId);
        } else {
          updateText('');
        }
      },
      focus: () => (textareaRef.current ?? manualSearchRef.current)?.focus(),
      setText: updateText,
      getTextarea: () => textareaRef.current,
      selectMode: (mode) => selectModeRef.current(mode),
    }),
    [isManual, text, updateText, userId]
  );

  useEffect(() => {
    const el = isManual ? null : textareaRef.current;
    if (el) autoResize(el);
    if (!userId) return;

    const flushText = () => {
      if (!el || !debounceRef.current) return;
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
      writeDraft(el.value, userId, selectedDate);
    };
    const flushDraft = () => {
      flushText();
      writeManualRowsDraft(manualRowsRef.current, userId);
    };

    window.addEventListener('beforeunload', flushDraft);

    return () => {
      window.removeEventListener('beforeunload', flushDraft);
      flushText();
    };
  }, [isManual, userId, selectedDate]);

  // Persist manual rows draft on change.
  useEffect(() => {
    if (!userId || !isManual) return;
    const timer = setTimeout(() => {
      writeManualRowsDraft(manualRows, userId);
    }, DRAFT_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [isManual, manualRows, userId]);

  const insertVoiceText = (words: string, edited: boolean) => {
    const el = textareaRef.current;
    if (!el || disabled || isManual) return false;
    const sentence = el.value.trimEnd();
    const next = sentence ? sentence + ' ' + words : words;
    if (next.trim().length > MEAL_TEXT_MAX_LENGTH) return false;
    updateText(next, next.length);
    voiceDraft.current = !edited;
    onTextareaSync?.();
    return true;
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    if (voiceDraft.current) {
      voiceDraft.current = false;
      track('voice_meal', { stage: 'edited' });
    }
    autoResize(el);
    setText(el.value);
    onTextareaSync?.();
    if (!userId) return;

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      debounceRef.current = null;
      writeDraft(el.value, userId, selectedDate);
    }, DRAFT_DEBOUNCE_MS);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // IME guard first: during a Telex composition, Enter commits the
    // composition and must reach neither the overlay nor submit.
    if (isComposingKey(e.nativeEvent)) return;
    // An overlay (the `/` picker) gets first refusal. When it consumes the
    // key the submit path below is skipped entirely; when nothing is open
    // this is a no-op and Enter behaves exactly as it always has.
    if (onTextareaKeyDown?.(e)) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const canSubmitNow =
        hasExternalContent ||
        hasMeaningfulText(textareaRef.current?.value ?? '');
      if (!disabled && canSubmitNow) {
        onSubmit();
      }
    }
  };

  const handleRowChange = (
    id: string,
    patch: Partial<Omit<ManualMealRow, 'id'>>
  ) => {
    setManualRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row))
    );
  };

  const handleRowAdd = (afterId?: string): string => {
    const newId = crypto.randomUUID();
    setManualRows((prev) => {
      const newRow = createEmptyRow(newId);
      // Prepend: new rows appear at the top so the list grows upward toward
      // the "Add food" button above it.
      if (!afterId) return [newRow, ...prev];
      const idx = prev.findIndex((row) => row.id === afterId);
      const next = [...prev];
      next.splice(idx + 1, 0, newRow);
      return next;
    });
    return newId;
  };

  const handleRowRemove = (id: string) => {
    setManualRows((prev) => {
      const next = prev.filter((row) => row.id !== id);
      return next.length > 0 ? next : [createEmptyRow(crypto.randomUUID())];
    });
  };

  const canSubmit =
    !disabled &&
    (isManual
      ? hasCompleteRow(manualRows)
      : hasMeaningfulText(text) || Boolean(hasExternalContent));

  return {
    text,
    textareaRef,
    manualSearchRef,
    manualRows,
    manualName,
    setManualName,
    canSubmit,
    insertVoiceText,
    handleChange,
    handleKeyDown,
    handleRowChange,
    handleRowAdd,
    handleRowRemove,
  };
}
