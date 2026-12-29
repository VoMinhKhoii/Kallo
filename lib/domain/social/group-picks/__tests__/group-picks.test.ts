import { describe, expect, it } from 'vitest';
import type { CircleMember } from '@/lib/actions/groups/types';
import { ApiError } from '@/lib/core/errors/client';
import {
  eligiblePicks,
  limitedMember,
  rejectionFor,
  samePicks,
} from '../group-picks';

function friend(userId: string, displayName: string): CircleMember {
  return {
    friendshipId: `f-${userId}`,
    status: 'accepted',
    direction: null,
    profile: {
      userId,
      handle: userId,
      displayName,
      avatarSeed: null,
      avatarUrl: null,
      hasCustomAvatar: false,
    },
  };
}

const MINH = friend('u-minh', 'Minh Anh');
const SARAH = friend('u-sarah', 'Sarah K.');

function limitError(memberId?: string) {
  return new ApiError(
    'CIRCLE_LIMIT_REACHED',
    409,
    false,
    'Sarah K. đã đạt giới hạn 2 nhóm của gói miễn phí.',
    undefined,
    undefined,
    undefined,
    memberId
  );
}

describe('eligiblePicks', () => {
  it('keeps only picks still in the latest eligible list, sorted', () => {
    const picks = eligiblePicks(new Set(['u-sarah', 'u-gone', 'u-minh']), [
      MINH,
      SARAH,
    ]);
    expect(picks).toEqual(['u-minh', 'u-sarah']);
  });
});

describe('samePicks', () => {
  it('ignores order and catches any change', () => {
    expect(samePicks(['a', 'b'], ['b', 'a'])).toBe(true);
    expect(samePicks(['a', 'b'], ['a'])).toBe(false);
    expect(samePicks(['a', 'b'], ['a', 'c'])).toBe(false);
  });
});

describe('rejectionFor', () => {
  it('reads a member limit and its member id', () => {
    expect(rejectionFor(limitError('u-sarah'), ['u-minh', 'u-sarah'])).toEqual({
      kind: 'limit',
      picks: ['u-minh', 'u-sarah'],
      memberId: 'u-sarah',
    });
  });

  it('treats any other failure as retryable', () => {
    expect(rejectionFor(new TypeError('fetch failed'), ['u-minh'])).toEqual({
      kind: 'failed',
      picks: ['u-minh'],
    });
    expect(
      rejectionFor(new ApiError('FEATURE_LOCKED', 402, false), ['u-minh'])
    ).toEqual({ kind: 'failed', picks: ['u-minh'] });
  });
});

describe('limitedMember', () => {
  const members = [MINH, SARAH];

  it('names a submitted member the server pointed at', () => {
    const rejection = rejectionFor(limitError('u-sarah'), [
      'u-minh',
      'u-sarah',
    ]);
    expect(limitedMember(rejection, members)).toBe(SARAH);
  });

  it('has no name without a member id', () => {
    const rejection = rejectionFor(limitError(), ['u-minh', 'u-sarah']);
    expect(limitedMember(rejection, members)).toBeUndefined();
  });

  it('has no name when the id was not part of the submission', () => {
    const rejection = rejectionFor(limitError('u-sarah'), ['u-minh']);
    expect(limitedMember(rejection, members)).toBeUndefined();
  });

  it('has no name when the id is not a known friend', () => {
    const rejection = rejectionFor(limitError('u-other'), ['u-other']);
    expect(limitedMember(rejection, members)).toBeUndefined();
  });
});
