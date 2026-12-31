import {
  authed,
  type JsonSchema,
  MEAL_ID_CONFLICT_ERROR,
  OBJECTIONABLE_CONTENT_ERROR,
  type PathItem,
  pathParam,
  PAYLOAD_TOO_LARGE_ERROR,
  ref,
  STORAGE_PAUSED_ERROR,
} from '@/lib/api/openapi/components';
import { fileUploadBody } from '@/lib/api/openapi/paths/support';

const TAGS = ['Circle'];

const shareIdBody = (
  extra: Record<string, JsonSchema> = {},
  required: string[] = []
): JsonSchema => ({
  type: 'object',
  required: ['shareId', ...required],
  properties: {
    shareId: {
      type: 'string',
      format: 'uuid',
      description: 'The shared meal.',
    },
    ...extra,
  },
});

const profileResponse: JsonSchema = {
  type: 'object',
  properties: { profile: ref('PublicProfile') },
};

/** Sharing a meal, reacting to one, and the public profile that carries them. */
export const SHARE_PATHS: Record<string, PathItem> = {
  '/api/v1/groups/shares': {
    post: authed({
      operationId: 'setMealVisibility',
      summary: 'Share or unshare a meal',
      description:
        'Flips one meal between `private` and `circle`. The default for new meals is set separately by `updateSharingPreference`.',
      tags: TAGS,
      body: {
        type: 'object',
        required: ['mealId', 'visibility'],
        properties: {
          mealId: {
            type: 'string',
            format: 'uuid',
            description: 'The meal to change.',
          },
          visibility: { type: 'string', enum: ['private', 'circle'] },
        },
      },
      ok: ref('Acknowledgement'),
      extraErrors: PAYLOAD_TOO_LARGE_ERROR,
    }),
  },

  '/api/v1/groups/shares/{shareId}': {
    get: authed({
      operationId: 'getSharedMeal',
      summary: 'One shared meal and its replies',
      description:
        'The post behind a notification or a `/circle/<shareId>` link, in the same entry shape the feeds return. Answers 404 both when the share is gone and when it was never yours to see — reading one post never marks a feed read.',
      tags: TAGS,
      parameters: [pathParam('shareId', 'The shared meal to read.')],
      ok: {
        type: 'object',
        properties: { entry: ref('SharedMealEntry') },
      },
    }),
  },

  '/api/og/macro-card/{shareId}': {
    get: authed({
      operationId: 'getMacroCardImage',
      summary: 'Render a shared meal as a PNG card',
      description:
        'The shareable macro card for a shared meal: dish name, calories and a macro bar, rendered server-side as a 1080×1920 PNG. Needs a session, and applies the same visibility rule as `getSharedMeal` — your own share, or a non-private one from someone in your circle — so a share you cannot see answers 404, exactly like one that does not exist. Rate limited per user (the render is CPU-heavy). The image is cached privately, per viewer.',
      tags: TAGS,
      parameters: [pathParam('shareId', 'UUID of the shared meal.')],
      // `format: binary` is the signal generators use to hand back raw bytes
      // rather than decode the body as text.
      ok: { type: 'string', format: 'binary', contentMediaType: 'image/png' },
      okMedia: 'image/png',
      okDescription: 'The rendered card.',
    }),
  },

  '/api/v1/groups/shares/log': {
    post: authed({
      operationId: 'logSharedMeal',
      summary: 'Copy or split a friend’s meal',
      description:
        'Logs someone else’s shared meal as your own. `factor` is 1 to copy the whole thing or 0.5 to take half — the case where two people ate one dish.',
      tags: TAGS,
      extraErrors: { ...PAYLOAD_TOO_LARGE_ERROR, ...MEAL_ID_CONFLICT_ERROR },
      body: shareIdBody(
        {
          factor: {
            type: 'number',
            enum: [1, 0.5],
            description: '1 copies the meal, 0.5 takes half of it.',
          },
          loggedDate: { type: 'string', format: 'date' },
          timezoneOffset: { type: 'integer' },
          newMealId: {
            type: 'string',
            format: 'uuid',
            description:
              'Client-generated id for the meal that will be created.',
          },
        },
        ['factor', 'loggedDate', 'timezoneOffset']
      ),
      ok: ref('MealWriteResult'),
    }),
  },

  '/api/v1/groups/shares/reaction': {
    post: authed({
      operationId: 'toggleShareReaction',
      summary: 'React to a shared meal',
      description:
        'Toggles the caller’s reaction on or off. There is one reaction type.',
      tags: TAGS,
      extraErrors: PAYLOAD_TOO_LARGE_ERROR,
      body: shareIdBody(),
      ok: ref('Acknowledgement'),
    }),
  },

  '/api/v1/groups/shares/reply': {
    post: authed({
      operationId: 'replyToShare',
      summary: 'Comment on a shared meal',
      description:
        'Adds a reply to a share the caller can see. A block between the caller and the share’s owner answers 404, even through a shared group. Text that hits the objectionable-term filter answers 422.',
      tags: TAGS,
      extraErrors: {
        ...PAYLOAD_TOO_LARGE_ERROR,
        ...OBJECTIONABLE_CONTENT_ERROR,
      },
      body: shareIdBody(
        {
          body: {
            type: 'string',
            minLength: 1,
            maxLength: 500,
            description: 'Reply text, trimmed.',
          },
          replyId: {
            type: 'string',
            format: 'uuid',
            description:
              'Client-generated id for the new reply, so a retried request is idempotent.',
          },
        },
        ['body']
      ),
      ok: {
        type: 'object',
        required: ['id', 'author', 'isSelf', 'body', 'createdAt'],
        properties: {
          id: { type: 'string', format: 'uuid' },
          author: ref('PublicProfile'),
          isSelf: { type: 'boolean' },
          body: { type: 'string' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      okDescription: 'The stored reply.',
    }),
  },

  '/api/v1/groups/meal-share': {
    post: authed({
      operationId: 'shareMealWithFriends',
      summary: 'Send a meal to specific friends',
      description:
        '`copy` sends the meal for them to log as-is. `split` sends an invite for each recipient to log exactly their own portion of it — the shared-dish case.',
      tags: TAGS,
      extraErrors: PAYLOAD_TOO_LARGE_ERROR,
      body: {
        type: 'object',
        required: ['mealId', 'friendUserIds', 'mode'],
        properties: {
          mealId: { type: 'string', format: 'uuid' },
          friendUserIds: {
            type: 'array',
            items: { type: 'string', format: 'uuid' },
            description: 'Recipients. Must be accepted connections.',
          },
          mode: { type: 'string', enum: ['copy', 'split'] },
          myParts: {
            type: 'integer',
            minimum: 2,
            maximum: 18,
            description:
              'Uneven split only: the sender’s own run, in parts of a 20-part dish. Omit for the even 1/(N+1) split.',
          },
          splits: {
            type: 'array',
            description:
              'Uneven split only: one entry per recipient. Must cover every id in `friendUserIds` and sum with `myParts` to exactly 20.',
            items: {
              type: 'object',
              required: ['userId', 'parts'],
              properties: {
                userId: { type: 'string', format: 'uuid' },
                parts: { type: 'integer', minimum: 2, maximum: 18 },
              },
            },
          },
        },
      },
      ok: ref('Acknowledgement'),
    }),
  },

  '/api/v1/groups/profile': {
    get: authed({
      operationId: 'getMyPublicProfile',
      summary: 'The caller’s public profile',
      description:
        'Name, avatar and invite link. A shareable link is provisioned on first access, so this always returns a profile — there is no claim step.',
      tags: TAGS,
      ok: profileResponse,
    }),
    post: authed({
      operationId: 'updateMyPublicProfile',
      summary: 'Change the invite handle or display name',
      description:
        'Changing the handle changes the invite link, so links already shared stop resolving.',
      tags: TAGS,
      body: {
        type: 'object',
        required: ['handle'],
        properties: {
          handle: {
            type: 'string',
            description: 'The editable end of the invite link.',
          },
          displayName: { type: 'string' },
          avatarSeed: {
            type: 'string',
            description: 'Seed for the generated avatar.',
          },
        },
      },
      ok: profileResponse,
      extraErrors: {
        ...PAYLOAD_TOO_LARGE_ERROR,
        ...OBJECTIONABLE_CONTENT_ERROR,
      },
    }),
  },

  '/api/v1/groups/profile/name': {
    post: authed({
      operationId: 'renameMyPublicProfile',
      summary: 'Rename yourself',
      description:
        'Change only the display name. Existing invite links stay valid. Send null to show the handle again.',
      tags: TAGS,
      body: {
        type: 'object',
        required: ['displayName'],
        properties: {
          displayName: {
            type: ['string', 'null'],
            minLength: 1,
            maxLength: 50,
          },
        },
      },
      ok: profileResponse,
      extraErrors: {
        ...PAYLOAD_TOO_LARGE_ERROR,
        ...OBJECTIONABLE_CONTENT_ERROR,
      },
    }),
  },

  '/api/v1/groups/profile/avatar': {
    post: authed({
      operationId: 'uploadAvatar',
      summary: 'Upload an avatar photo',
      description:
        'Multipart upload with a single `file` field, under 5 MB (PNG, JPEG or WebP). The server checks the bytes, re-encodes them to a 512px WebP and stores that — never the upload itself — under a path built from the caller’s id.',
      tags: TAGS,
      body: fileUploadBody('The avatar image, under 5 MB.'),
      bodyMedia: 'multipart/form-data',
      ok: profileResponse,
      extraErrors: STORAGE_PAUSED_ERROR,
    }),
    delete: authed({
      operationId: 'deleteAvatar',
      summary: 'Remove the avatar photo',
      description: 'Falls back to the generated avatar.',
      tags: TAGS,
      ok: profileResponse,
    }),
  },
};
