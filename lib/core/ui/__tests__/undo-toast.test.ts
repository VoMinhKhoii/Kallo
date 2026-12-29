import { describe, expect, it, vi } from 'vitest';
import { deferredUndo } from '../undo-toast';

describe('deferredUndo', () => {
  it('allows five seconds to undo and ignores subsequent dismissals', () => {
    const commit = vi.fn();
    const restore = vi.fn();
    const toast = deferredUndo('Undo', commit, restore);
    expect(toast.duration).toBe(5000);
    toast.action.onClick();
    toast.action.onClick();
    toast.onDismiss();
    toast.onAutoClose();
    expect(restore).toHaveBeenCalledOnce();
    expect(commit).not.toHaveBeenCalled();
  });

  it.each(['onDismiss', 'onAutoClose'] as const)(
    '%s commits once and a late tap cannot restore',
    (event) => {
      const commit = vi.fn();
      const restore = vi.fn();
      const toast = deferredUndo('Undo', commit, restore);
      toast[event]();
      toast.onDismiss();
      toast.onAutoClose();
      toast.action.onClick();
      expect(commit).toHaveBeenCalledOnce();
      expect(restore).not.toHaveBeenCalled();
    }
  );
});
