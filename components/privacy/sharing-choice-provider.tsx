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
import { setAutoShareToCircle } from '@/lib/actions/visibility/sharing-preferences';
import { getOnboardingProfile } from '@/lib/domain/onboarding/actions';
import { SharingChoiceContext } from '@/lib/domain/social/shares/sharing-choice';

interface AutoShareSetting {
  enabled: boolean;
  setEnabled: (enabled: boolean) => Promise<void>;
}

const AutoShareSettingContext = createContext<AutoShareSetting | null>(null);

export function useAutoShareSetting() {
  const ctx = useContext(AutoShareSettingContext);
  if (!ctx) {
    throw new Error(
      'useAutoShareSetting must be used within SharingChoiceProvider'
    );
  }
  return ctx;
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
    try {
      await setAutoShareToCircle(next);
      if (userRef.current !== chooser) return;
      needsChoiceRef.current = false;
      setEnabledState(next);
      setOpen(false);
      pendingRef.current?.resolve();
      pendingRef.current = null;
    } catch (error) {
      console.error('Failed to save the sharing choice:', error);
      setFailed(true);
    } finally {
      writingRef.current = false;
      setSaving(null);
    }
  };

  const setEnabled = useCallback(async (next: boolean) => {
    await setAutoShareToCircle(next);
    needsChoiceRef.current = false;
    setEnabledState(next);
  }, []);

  const gate = useMemo(() => ({ ensure }), [ensure]);
  const setting = useMemo(
    () => ({ enabled, setEnabled }),
    [enabled, setEnabled]
  );

  return (
    <SharingChoiceContext.Provider value={gate}>
      <AutoShareSettingContext.Provider value={setting}>
        {children}
        <SharingChoiceDialog
          open={open}
          saving={saving}
          failed={failed}
          onChoose={choose}
          onCancel={cancel}
        />
      </AutoShareSettingContext.Provider>
    </SharingChoiceContext.Provider>
  );
}
