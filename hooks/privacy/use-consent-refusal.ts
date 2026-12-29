'use client';

import { useCallback, useState } from 'react';
import type { AiConsentGate } from '@/lib/domain/privacy/consent-gate';

export interface ConsentRefusalNotice {
  draft: string;
  onReview: () => void;
}

export function useConsentRefusal(aiConsent: AiConsentGate, scope: string) {
  const [refusal, setRefusal] = useState<{
    scope: string;
    draft: string;
  } | null>(null);

  const onRefused = useCallback(
    (draft: string) => setRefusal({ scope, draft }),
    [scope]
  );
  const onStart = useCallback(() => setRefusal(null), []);

  const notice: ConsentRefusalNotice | null =
    refusal?.scope === scope
      ? {
          draft: refusal.draft,
          onReview: () => {
            void aiConsent.review().then((granted) => {
              if (granted) {
                setRefusal((current) => (current === refusal ? null : current));
              }
            });
          },
        }
      : null;

  return { onRefused, onStart, notice };
}
