import { describe, expect, it } from 'vitest';
import { cn } from '@/lib/core/ui/cn';

describe('cn utility', () => {
  it('handles conditional classes', () => {
    expect(cn('base', false && 'hidden', 'visible')).toBe('base visible');
  });

  it('resolves Tailwind conflicts (last wins)', () => {
    expect(cn('px-4', 'px-8')).toBe('px-8');
  });
});
