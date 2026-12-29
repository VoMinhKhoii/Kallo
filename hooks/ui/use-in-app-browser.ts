import { useEffect, useState } from 'react';
import { isInAppBrowser } from '@/lib/infra/platform/in-app-browser';

export function useIsInAppBrowser(): boolean {
  const [inApp, setInApp] = useState(false);
  useEffect(() => {
    setInApp(isInAppBrowser());
  }, []);
  return inApp;
}
