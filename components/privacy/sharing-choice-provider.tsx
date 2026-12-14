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
  shouldAsk: boolean;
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
    if (!needsChoiceRef.current) return Promise.resolve();
    if (!pendingRef.current) {
      let resolve!: () => void;
      let reject!: (error: Error) => void;
      const promise = new Promise<void>((done, abort) => {
        resolve = done;
        reject = abort;
      });
      pendingRef.current = { promise, resolve, reject };
      setFailed(false);
      setOpen(true);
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

  const setEnabled = useCallback(
    async (next: boolean) => {
      setEnabledState(next);
      try {
        await setAutoShareToCircle(next);
        needsChoiceRef.current = false;
      } catch (error) {
        setEnabledState(enabled);
        throw error;
      }
    },
    [enabled]
  );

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
