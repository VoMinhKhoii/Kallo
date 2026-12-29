'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { SharingChoiceDialog } from '@/components/privacy/sharing-choice-dialog';
import type { StoredSharingAnswer } from '@/hooks/settings/use-auto-share-setting';
import { setAutoShareToCircle } from '@/lib/actions/visibility/sharing-preferences';
import { getOnboardingProfile } from '@/lib/domain/onboarding/actions';
import { SharingChoiceContext } from '@/lib/domain/social/shares/sharing-choice';

interface StoredSharing {
  userId: string;
  enabled: boolean;
  adopt: (stored: StoredSharingAnswer) => void;
}

const StoredSharingContext = createContext<StoredSharing | null>(null);

export function useStoredSharing() {
  const ctx = useContext(StoredSharingContext);
  if (!ctx) {
    throw new Error(
      'useStoredSharing must be used within SharingChoiceProvider'
    );
  }
  return ctx;
}

async function choiceLanded(userId: string, next: boolean): Promise<boolean> {
  try {
    await setAutoShareToCircle(next, userId);
    return true;
  } catch (error) {
    console.error('Failed to save the sharing choice:', error);
  }
  try {
    const profile = await getOnboardingProfile();
    return (
      profile?.userId === userId &&
      !profile.shouldAskAutoShare &&
      profile.autoShareToCircle === next
    );
  } catch (error) {
    console.error('Failed to read the sharing choice:', error);
    return false;
  }
}

interface PendingChoice {
  promise: Promise<void>;
  resolve: () => void;
  reject: (error: Error) => void;
}

export function SharingChoiceProvider({
  userId,
  initialEnabled,
  shouldAsk,
  children,
}: {
  userId: string;
  initialEnabled: boolean;
  shouldAsk: boolean | null;
  children: React.ReactNode;
}) {
  const [enabled, setEnabledState] = useState(initialEnabled);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState<boolean | null>(null);
  const [failed, setFailed] = useState(false);
  const needsChoiceRef = useRef(shouldAsk);
  const pendingRef = useRef<PendingChoice | null>(null);
  const writingRef = useRef(false);
  const userRef = useRef(userId);

  useEffect(() => {
    if (userRef.current !== userId) {
      userRef.current = userId;
      pendingRef.current = null;
      setOpen(false);
      setFailed(false);
    }
    needsChoiceRef.current = shouldAsk;
    setEnabledState(initialEnabled);
  }, [userId, initialEnabled, shouldAsk]);

  const ensure = useCallback(() => {
    if (needsChoiceRef.current === false) return Promise.resolve();
    if (!pendingRef.current) {
      let resolve!: () => void;
      let reject!: (error: Error) => void;
      const promise = new Promise<void>((done, abort) => {
        resolve = done;
        reject = abort;
      });
      pendingRef.current = { promise, resolve, reject };
      setFailed(false);
      if (needsChoiceRef.current === null) {
        getOnboardingProfile().then(
          (profile) => {
            if (pendingRef.current?.promise !== promise) return;
            if (needsChoiceRef.current === null) {
              needsChoiceRef.current = profile?.shouldAskAutoShare === true;
              setEnabledState(profile?.autoShareToCircle ?? false);
            }
            if (needsChoiceRef.current) {
              setOpen(true);
            } else {
              pendingRef.current = null;
              resolve();
            }
          },
          (error) => {
            if (pendingRef.current?.promise !== promise) return;
            pendingRef.current = null;
            reject(error);
          }
        );
      } else {
        setOpen(true);
      }
    }
    return pendingRef.current.promise;
  }, []);

  const cancel = (error: Error) => {
    if (writingRef.current) return;
    pendingRef.current?.reject(error);
    pendingRef.current = null;
    setOpen(false);
  };

  const choose = async (next: boolean) => {
    if (writingRef.current) return;
    writingRef.current = true;
    const chooser = userRef.current;
    setSaving(next);
    setFailed(false);
    const landed = await choiceLanded(chooser, next);
    writingRef.current = false;
    setSaving(null);
    if (userRef.current !== chooser) return;
    if (!landed) {
      setFailed(true);
      return;
    }
    needsChoiceRef.current = false;
    setEnabledState(next);
    setOpen(false);
    pendingRef.current?.resolve();
    pendingRef.current = null;
  };

  const adopt = useCallback((stored: StoredSharingAnswer) => {
    if (stored.userId !== userRef.current) return;
    if (stored.chosen) needsChoiceRef.current = false;
    setEnabledState(stored.enabled);
  }, []);

  const gate = useMemo(() => ({ ensure }), [ensure]);
  const stored = useMemo(
    () => ({ userId, enabled, adopt }),
    [userId, enabled, adopt]
  );

  return (
    <SharingChoiceContext.Provider value={gate}>
      <StoredSharingContext.Provider value={stored}>
        {children}
        <SharingChoiceDialog
          open={open}
          saving={saving}
          failed={failed}
          onChoose={choose}
          onCancel={cancel}
        />
      </StoredSharingContext.Provider>
    </SharingChoiceContext.Provider>
  );
}
