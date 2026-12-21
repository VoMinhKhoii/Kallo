import { describe, expect, it } from 'vitest';
import {
  circleGroupHref,
  circleThreadHref,
} from '@/lib/domain/social/circle-routes';

const SHARE_ID = '3f1d2c4b-5a6e-4f70-8b91-0c2d3e4f5a6b';
const GROUP_ID = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';

describe('circle routes', () => {
  it('sends a share to the post own page', () => {
    expect(circleThreadHref(SHARE_ID)).toBe(`/circle/${SHARE_ID}`);
  });

  it('sends a group to its feed', () => {
    expect(circleGroupHref(GROUP_ID)).toBe(`/circle/g/${GROUP_ID}`);
  });
});
