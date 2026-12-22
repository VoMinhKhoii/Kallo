import { describe, expect, it } from 'vitest';
import {
  friendJoinedKey,
  groupAddedKey,
  shareInviteAcceptedKey,
  shareInviteKey,
  shareLoggedKey,
  shareReactionKey,
  shareReplyKey,
} from '@/lib/domain/notifications/group-keys';

const ID = 'b1ffcd00-ad1c-4ff9-8c7e-7ccace491b22';

describe('notification group keys', () => {
  it('prefixes every key with its event type', () => {
    expect(friendJoinedKey(ID)).toBe(`friend.joined:${ID}`);
    expect(groupAddedKey(ID)).toBe(`group.added:${ID}`);
    expect(shareInviteKey(ID)).toBe(`share.invite:${ID}`);
    expect(shareInviteAcceptedKey(ID)).toBe(`share.invite_accepted:${ID}`);
    expect(shareReactionKey(ID)).toBe(`share.reaction:${ID}`);
    expect(shareReplyKey(ID)).toBe(`share.reply:${ID}`);
    expect(shareLoggedKey(ID)).toBe(`share.logged:${ID}`);
  });
});
