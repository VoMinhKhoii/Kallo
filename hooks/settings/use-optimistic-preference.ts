'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

export function useOptimisticPreference({
  initialValue,
  save,
  errorMessage,
}: {
  initialValue: boolean;
  save: (next: boolean) => Promise<unknown>;
  errorMessage: string;
}) {
  const [enabled, setEnabled] = useState(initialValue);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const [seenValue, setSeenValue] = useState(initialValue);
  if (initialValue !== seenValue && !isPending) {
    setSeenValue(initialValue);
    setEnabled(initialValue);
  }

  const onChange = (checked: boolean) => {
    const previous = enabled;
    setEnabled(checked);

    startTransition(async () => {
      try {
        await save(checked);
        router.refresh();
      } catch {
        setEnabled(previous);
        toast.error(errorMessage);
      }
    });
  };

  return { enabled, isPending, onChange };
}
