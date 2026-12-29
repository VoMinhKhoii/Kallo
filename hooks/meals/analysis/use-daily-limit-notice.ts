'use client';

import {
  type Dispatch,
  type SetStateAction,
  useCallback,
  useState,
} from 'react';
import type { StreamAnalyzeInput } from '@/hooks/meals/analysis/use-stream-analysis';
import type { ChatMessage } from '@/lib/core/types/meal';
import { retractExchange } from '@/lib/domain/logging/retract-exchange';

export interface DailyLimitNotice {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEnterManually: () => void;
  focusComposer: () => void;
}

export function useDailyLimitNotice(args: {
  getRequest: () => StreamAnalyzeInput | null;
  selectedDate: string;
  setMessages: Dispatch<SetStateAction<ChatMessage[]>>;
  placeNote: (note: string) => boolean;
  enterManually: () => void;
  focusComposer: () => void;
}) {
  const {
    getRequest,
    selectedDate,
    setMessages,
    placeNote,
    enterManually,
    focusComposer,
  } = args;
  const [open, setOpen] = useState(false);

  const onDailyLimit = useCallback(
    (msgId: string) => {
      const request = getRequest();
      const note = request ? (request.displayText ?? request.message) : '';
      if (note && request?.loggedDate === selectedDate && placeNote(note)) {
        setMessages((prev) => retractExchange(prev, msgId).messages);
      }
      setOpen(true);
    },
    [getRequest, selectedDate, placeNote, setMessages]
  );

  const notice: DailyLimitNotice = {
    open,
    onOpenChange: setOpen,
    onEnterManually: () => {
      setOpen(false);
      enterManually();
    },
    focusComposer,
  };

  return { onDailyLimit, notice };
}
