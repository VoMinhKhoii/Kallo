export const UNDO_WINDOW_MS = 5_000;

export function deferredUndo(
  label: string,
  commit: () => void | Promise<void>,
  restore?: () => void
) {
  let settled = false;
  function finish() {
    if (settled) return;
    settled = true;
    return commit();
  }
  function undo() {
    if (settled) return;
    settled = true;
    restore?.();
  }
  return {
    duration: UNDO_WINDOW_MS,
    action: { label, onClick: undo },
    onAutoClose: finish,
    onDismiss: finish,
  };
}
