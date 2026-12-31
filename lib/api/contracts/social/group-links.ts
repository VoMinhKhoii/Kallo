import { z } from 'zod';
import { uuidSchema } from '@/lib/core/validation/primitives';

export const manageGroupLinkSchema = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('create') }),
  z.strictObject({ action: z.literal('revoke'), code: uuidSchema }),
  z.strictObject({
    action: z.enum(['approve', 'decline']),
    requestId: uuidSchema,
  }),
]);

export const useGroupLinkSchema = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('request') }),
  z.strictObject({ action: z.literal('withdraw'), requestId: uuidSchema }),
]);

export const groupLinkState = z.object({
  link: z
    .object({ code: uuidSchema, expiresAt: z.string().datetime() })
    .nullable(),
  requests: z.array(
    z.object({
      requestId: uuidSchema,
      handle: z.string(),
      displayName: z.string().nullable(),
    })
  ),
});

export const groupLinkPreview = z.discriminatedUnion('status', [
  z.object({ status: z.literal('available'), name: z.string() }),
  z.object({ status: z.literal('declined'), name: z.string() }),
  z.object({
    status: z.literal('pending'),
    name: z.string(),
    requestId: uuidSchema,
  }),
  z.object({
    status: z.literal('member'),
    name: z.string(),
    groupId: uuidSchema,
  }),
]);

export type LinkManagement = z.infer<typeof manageGroupLinkSchema>;
export type LinkResponse = z.infer<typeof useGroupLinkSchema>;
export type LinkState = z.infer<typeof groupLinkState>;
export type LinkPreview = z.infer<typeof groupLinkPreview>;
