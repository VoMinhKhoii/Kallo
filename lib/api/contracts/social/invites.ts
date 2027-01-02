import { z } from 'zod';
import { uuidSchema } from '@/lib/core/validation/primitives';

export const INVITE_ALPHABET = '23456789bcdfghjkmnpqrstvwxyz';
export const INVITE_CODE_LENGTH = 10;

export const inviteCodeSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(new RegExp(`^[${INVITE_ALPHABET}]{${INVITE_CODE_LENGTH}}$`));

export const inviteLinkSchema = z.object({
  code: inviteCodeSchema,
  expiresAt: z.string().datetime(),
});

export const groupLinkSchema = z.object({ link: inviteLinkSchema.nullable() });

export const manageGroupLinkSchema = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('create') }),
  z.strictObject({ action: z.literal('disable'), code: inviteCodeSchema }),
]);

export const invitationSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('friend'),
    status: z.enum(['open', 'joined', 'own']),
    from: z.string(),
  }),
  z.object({
    kind: z.literal('group'),
    status: z.enum(['open', 'joined', 'full']),
    from: z.string(),
    name: z.string(),
    groupId: uuidSchema.nullable(),
  }),
]);

export type InviteLink = z.infer<typeof inviteLinkSchema>;
export type GroupLink = z.infer<typeof groupLinkSchema>;
export type ManageGroupLink = z.infer<typeof manageGroupLinkSchema>;
export type Invitation = z.infer<typeof invitationSchema>;
