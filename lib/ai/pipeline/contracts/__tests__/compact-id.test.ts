import { describe, expect, it } from 'vitest';
import { isCompactPipelineId } from '@/lib/ai/pipeline/contracts/compact-id';

describe('pipeline id predicates', () => {
  it('accepts compact run-scoped IDs and rejects malformed values', () => {
    expect(isCompactPipelineId('m1')).toBe(true);
    expect(isCompactPipelineId('i42')).toBe(true);
    expect(isCompactPipelineId('meal-1')).toBe(false);
    expect(isCompactPipelineId('m0')).toBe(false);
  });
});
