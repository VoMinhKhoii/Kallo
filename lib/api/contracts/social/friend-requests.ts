import { z } from 'zod';
import { uuidSchema } from '@/lib/core/validation/primitives';

export const friendRequestBodySchema = z.discriminatedUnion('action', [
  z.strictObject({
    action: z.literal('send'),
    groupId: uuidSchema,
    targetUserId: uuidSchema,
  }),
  z.strictObject({
    action: z.enum(['accept', 'decline', 'cancel']),
    friendshipId: uuidSchema,
    targetUserId: uuidSchema,
  }),
]);
export type FriendRequestBody = z.infer<typeof friendRequestBodySchema>;
