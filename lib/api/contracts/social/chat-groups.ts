/**
 * Contract for the chat-group write surface (`POST /api/v1/chat-groups`,
 * `POST /api/v1/chat-groups/{groupId}/members`,
 * `PATCH /api/v1/chat-groups/{groupId}`).
 *
 * Parsed by the route handlers and published through `fromZod` in the OpenAPI
 * spec, so this file must NEVER value-import a server action or any
 * 'server-only'/db/supabase module. The field rules (trimmed 1–60 char name,
 * 1–49/50 uuid member ids) are the action-level ones from
 * `@/lib/core/validation/chat`, reused here rather than re-declared, so the
 * route boundary, the action and the published spec share one definition.
 *
 * `groupId` is NOT part of the add-members body: it comes from the path.
 * Unknown keys are stripped (Zod's default), so nothing a client adds to the
 * body reaches the action.
 */
import { z } from 'zod';
import {
  addChatGroupMembersSchema,
  createChatGroupSchema,
  renameChatGroupSchema,
} from '@/lib/core/validation/chat';
import { uuidSchema } from '@/lib/core/validation/primitives';

/** Drop repeated ids, keeping first-seen order. The action dedupes too; doing
 * it at the boundary means the bound applies to distinct people. */
const dedupe = (ids: string[]) => [...new Set(ids)];

/** Request body for `POST /api/v1/chat-groups`. */
export const createChatGroupBodySchema = z.object({
  name: createChatGroupSchema.shape.name,
  memberUserIds: createChatGroupSchema.shape.memberUserIds.transform(dedupe),
});

/** Request body for `POST /api/v1/chat-groups/{groupId}/members`. */
export const addChatGroupMembersBodySchema = z.object({
  memberUserIds:
    addChatGroupMembersSchema.shape.memberUserIds.transform(dedupe),
});

/** Request body for `PATCH /api/v1/chat-groups/{groupId}` (the id is the
 * path segment, not a body field). */
export const renameChatGroupBodySchema = z.object({
  name: renameChatGroupSchema.shape.name,
});

export const transferGroupBodySchema = z.object({ newOwnerUserId: uuidSchema });

export type CreateChatGroupBody = z.infer<typeof createChatGroupBodySchema>;
export type AddChatGroupMembersBody = z.infer<
  typeof addChatGroupMembersBodySchema
>;
