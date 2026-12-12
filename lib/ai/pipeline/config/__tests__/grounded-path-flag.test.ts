import { describe, expect, it } from 'vitest';
import { isPipelineV2Enabled } from '@/lib/ai/pipeline/config/grounded-path-flag';

describe('isPipelineV2Enabled', () => {
  it('defaults to true (v2 is the production default)', () => {
    expect(isPipelineV2Enabled({})).toBe(true);
  });

  it('honors truthy values', () => {
    expect(isPipelineV2Enabled({ PIPELINE_V2_ENABLED: 'true' })).toBe(true);
    expect(isPipelineV2Enabled({ PIPELINE_V2_ENABLED: '1' })).toBe(true);
    expect(isPipelineV2Enabled({ PIPELINE_V2_ENABLED: 'on' })).toBe(true);
  });

  it('honors falsy values explicitly (v1 fallback)', () => {
    expect(isPipelineV2Enabled({ PIPELINE_V2_ENABLED: 'false' })).toBe(false);
    expect(isPipelineV2Enabled({ PIPELINE_V2_ENABLED: '0' })).toBe(false);
  });

  it('falls back to the default (true) on unknown values', () => {
    expect(isPipelineV2Enabled({ PIPELINE_V2_ENABLED: 'garbage' })).toBe(true);
  });
});
