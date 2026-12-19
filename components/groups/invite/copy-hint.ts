export type CopyHint =
  | 'copySelectedMac'
  | 'copySelectedCtrl'
  | 'copySelectedTouch';

export function copyHintFor(browser: Window): CopyHint {
  if (browser.matchMedia?.('(pointer: coarse)').matches) {
    return 'copySelectedTouch';
  }
  return /Mac|iPhone|iPad|iPod/u.test(browser.navigator.userAgent)
    ? 'copySelectedMac'
    : 'copySelectedCtrl';
}
