import { expect, it, vi } from 'vitest';
import enApp from '@/apps/mobile-flutter/assets/l10n/en.json';
import viApp from '@/apps/mobile-flutter/assets/l10n/vi.json';
import en from '@/messages/en/groups.json';
import vi_ from '@/messages/vi/groups.json';

vi.mock('@/lib/infra/db/client', () => ({}));

const { FREE_FRIEND_LIMIT, FREE_GROUP_LIMIT } = await import('../circle-quota');

it.each([en, vi_, enApp.groups, viApp.groups])(
  'an invitation names the limits the server enforces (%#)',
  ({ invitation }) => {
    expect(invitation.limitGroup.match(/\d+/g)).toEqual([
      String(FREE_GROUP_LIMIT),
    ]);
    expect(invitation.limitFriend.match(/\d+/g)).toEqual([
      String(FREE_FRIEND_LIMIT),
    ]);
  }
);
