'use client';

import { createContext, useContext, useMemo } from 'react';
import { AiConsentDialog } from '@/components/privacy/ai-consent-dialog';
import {
  type AiConsentSetting,
  useAiConsentController,
} from '@/hooks/privacy/use-ai-consent-controller';
import type { AiConsentGate } from '@/lib/domain/privacy/consent-gate';
import type { AiConsentStatus } from '@/lib/domain/privacy/consent-status';

interface AiConsentContextValue {
  gate: AiConsentGate;
  setting: AiConsentSetting;
}

const AiConsentContext = createContext<AiConsentContextValue | null>(null);

export function useAiConsent() {
  const ctx = useContext(AiConsentContext);
  if (!ctx) {
    throw new Error('useAiConsent must be used within AiConsentProvider');
  }
  return ctx;
}

export function AiConsentProvider({
  initialStatus,
  children,
}: {
  initialStatus: AiConsentStatus;
  children: React.ReactNode;
}) {
  const { gate, setting, notice, onContinue, onNotNow } =
    useAiConsentController(initialStatus);

  const value = useMemo(() => ({ gate, setting }), [gate, setting]);

  return (
    <AiConsentContext.Provider value={value}>
      {children}
      <AiConsentDialog
        notice={notice}
        onContinue={onContinue}
        onNotNow={onNotNow}
      />
    </AiConsentContext.Provider>
  );
}
