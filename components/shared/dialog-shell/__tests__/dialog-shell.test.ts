import { describe, expect, it } from 'vitest';
import { dialogShell } from '../dialog-shell';

describe('dialogShell.error', () => {
  it('is the left-aligned true-red line with no margin of its own', () => {
    expect(dialogShell.error).toBe(
      'text-left font-sans-display text-[13px] leading-5 text-kallo-error'
    );
    expect(dialogShell.error).not.toMatch(/\b-?m[trblxy]?-/);
    expect(dialogShell.error).not.toContain('kallo-danger');
  });
});
