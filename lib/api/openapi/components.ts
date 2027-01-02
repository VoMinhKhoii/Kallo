import type { ZodType } from 'zod';
import { z } from 'zod';
import { timezoneOffsetSchema } from '@/lib/core/validation/primitives';

/**
 * The building blocks every path file uses.
 *
 * OpenAPI 3.1 *is* JSON Schema 2020-12, which is why `fromZod` can hand a
 * contract schema straight through with no adapter library: the request shapes
 * the routes already validate against become the documented request shapes, and
 * the two cannot drift apart because there is only one of them.
 */

export type JsonSchema = Record<string, unknown>;

export interface Parameter {
  name: string;
  in: 'query' | 'path';
  required?: boolean;
  description: string;
  schema: JsonSchema;
}

export interface Operation {
  operationId: string;
  summary: string;
  description: string;
  tags: string[];
  parameters?: Parameter[];
  requestBody?: JsonSchema;
  responses: JsonSchema;
  security?: JsonSchema[];
  'x-internal'?: boolean;
}

export type PathItem = Partial<
  Record<'get' | 'post' | 'put' | 'patch' | 'delete', Operation>
>;

/** A zod contract as an inline JSON Schema, minus the `$schema` preamble. */
export function fromZod(schema: ZodType): JsonSchema {
  const { $schema, ...rest } = z.toJSONSchema(schema, {
    target: 'draft-2020-12',
    io: 'input',
  }) as JsonSchema & { $schema?: string };
  return rest;
}

export const ref = (name: string): JsonSchema => ({
  $ref: `#/components/schemas/${name}`,
});

export const errorResponse = (description: string): JsonSchema => ({
  description,
  content: { 'application/json': { schema: ref('Error') } },
});

/**
 * The error statuses every route can produce.
 *
 * Attached centrally rather than per operation because they come from shared
 * machinery — `handleRouteError` maps a ZodError to 400 and `serializeError`
 * maps an AppError to its status — so an operation that omitted one would be
 * documenting a difference that does not exist.
 */
const COMMON_ERRORS: JsonSchema = {
  '400': errorResponse('Request validation failed (`VALIDATION_FAILED`).'),
  '429': errorResponse(
    'Rate limited (`RATE_LIMITED`). Carries a `Retry-After` header when a wait is known.'
  ),
  '500': errorResponse('Unhandled server error (`INTERNAL`).'),
};

/**
 * The 413 a bounded-body route can produce. Not in COMMON_ERRORS: only the
 * handful of routes that read a request body through `readBoundedBody` can
 * answer it, and documenting it on the rest would describe a response they
 * cannot give.
 */
export const PAYLOAD_TOO_LARGE_ERROR: JsonSchema = {
  '413': errorResponse(
    'Request body exceeded the route’s byte cap (`PAYLOAD_TOO_LARGE`). Not retryable — send less.'
  ),
};

/**
 * The 409 an insert with a client-generated meal id can produce when that id
 * is already taken. One message whoever owns the existing row, so the response
 * reveals nothing about other accounts. Retrying the same id cannot succeed.
 */
export const MEAL_ID_CONFLICT_ERROR: JsonSchema = {
  '409': errorResponse(
    'The client-generated meal id is already in use (`CONFLICT`). Not retryable — generate a new id.'
  ),
};

export const GROUP_LIMIT_ERROR: JsonSchema = {
  '409': errorResponse(
    'A selected friend has reached their group limit (`CIRCLE_LIMIT_REACHED`). No members were added.'
  ),
};

export const REPORT_ID_CONFLICT_ERROR: JsonSchema = {
  '409': errorResponse(
    'The `reportId` already belongs to a different report (`CONFLICT`). Not retryable — generate a new id.'
  ),
};

/**
 * The 503 a fail-closed spend route can produce. Not in COMMON_ERRORS: only a
 * route whose rate-limit policy has `failMode: 'closed'` (today, OCR alone via
 * `withOcrGuard`) answers it — when the limiter itself cannot reach a verdict,
 * admitting the request would mean unbounded spend, so it fails closed rather
 * than serving. Retryable, carries `Retry-After`.
 */
export const RATE_LIMITER_UNAVAILABLE_ERROR: JsonSchema = {
  '503': errorResponse(
    'The rate limiter could not reach a verdict on a spend-gated route (`RATE_LIMITER_UNAVAILABLE`). Retryable — honour `Retry-After`.'
  ),
};

/**
 * The 503 a storage route answers once the R2 free-tier cap
 * (`lib/infra/storage/usage-cap.ts`) holds uploads or photo links back.
 * Retryable later; nothing is wrong with the request.
 */
export const STORAGE_PAUSED_ERROR: JsonSchema = {
  '503': errorResponse(
    'Storage is holding back at its free-tier cap (`STORAGE_PAUSED`): uploads, or links to stored photos, are paused. Retryable later.'
  ),
};

/**
 * The 403 an AI-processing route answers while the user has not consented to
 * sending their content to the third-party AI provider (App Store 5.1.2(i)).
 * Only the routes that call the provider can give it.
 */
export const AI_CONSENT_REQUIRED_ERROR: JsonSchema = {
  '403': errorResponse(
    'The user has not consented to third-party AI processing (`ai_consent_required`). Not retryable until consent is granted via `PUT /api/v1/profile/ai-consent`.'
  ),
};

/**
 * The 422 a user-generated-text write can produce when the text hits the
 * objectionable-term filter (`lib/domain/social/moderation/text-filter.ts`):
 * share replies, chat messages, chat group names and circle display names.
 */
export const OBJECTIONABLE_CONTENT_ERROR: JsonSchema = {
  '422': errorResponse(
    'The text contains language that is not allowed (`objectionable_content`). Not retryable as-is — edit the text.'
  ),
};

const AUTH_ERRORS: JsonSchema = {
  '401': errorResponse('No valid session (`NOT_AUTHENTICATED`).'),
  '402': errorResponse(
    'The plan does not include this feature (`feature_locked`).'
  ),
  '404': errorResponse('No such resource, or it is not yours (`NOT_FOUND`).'),
};

const INTERNAL_NOTE =
  'First-party endpoint: it exists to serve the Kallo web and mobile clients and is not a stability contract for third parties. It may change without a version bump.';

interface OperationInput {
  operationId: string;
  summary: string;
  description: string;
  tags: string[];
  parameters?: Parameter[];
  /** Request body schema — usually `fromZod(someContract)`. */
  body?: JsonSchema;
  bodyDescription?: string;
  /** Media type of the request body. Defaults to `application/json`. */
  bodyMedia?: string;
  /** Success response schema. */
  ok: JsonSchema;
  okStatus?: '200' | '201' | '204' | '302' | '307';
  okDescription?: string;
  /** Media type of the success response. Defaults to `application/json`. */
  okMedia?: string;
  /** Extra documented failures, e.g. `PAYLOAD_TOO_LARGE_ERROR`. */
  extraErrors?: JsonSchema;
}

function build(input: OperationInput, authenticated: boolean): Operation {
  const status = input.okStatus ?? '200';
  const responses: JsonSchema = {
    [status]: {
      description: input.okDescription ?? 'Success.',
      ...(status === '204' || status === '302' || status === '307'
        ? {}
        : {
            content: {
              [input.okMedia ?? 'application/json']: { schema: input.ok },
            },
          }),
    },
    ...COMMON_ERRORS,
    ...(authenticated ? AUTH_ERRORS : {}),
    ...(input.extraErrors ?? {}),
  };

  return {
    operationId: input.operationId,
    summary: input.summary,
    description: authenticated
      ? `${input.description}\n\n${INTERNAL_NOTE}`
      : input.description,
    tags: input.tags,
    ...(input.parameters ? { parameters: input.parameters } : {}),
    ...(input.body
      ? {
          requestBody: {
            required: true,
            description: input.bodyDescription,
            content: {
              [input.bodyMedia ?? 'application/json']: { schema: input.body },
            },
          },
        }
      : {}),
    responses,
    ...(authenticated
      ? { security: [{ supabaseBearer: [] }], 'x-internal': true }
      : { security: [] }),
  };
}

/** An operation requiring a Supabase user JWT. */
export const authed = (input: OperationInput): Operation => build(input, true);

/** An operation callable with no credentials at all. */
export const open = (input: OperationInput): Operation => build(input, false);

// --- Reusable parameters -----------------------------------------------------
// The same three query parameters appear on most read endpoints. Declaring them
// once keeps their descriptions identical everywhere, which is the difference
// between a spec an agent can generalise from and one it has to re-read per
// operation.

export const dateParam: Parameter = {
  name: 'date',
  in: 'query',
  required: true,
  description:
    "The calendar day to read, `YYYY-MM-DD`, in the user's own timezone.",
  schema: { type: 'string', format: 'date' },
};

/**
 * Required: a route that passes `tz` through `parseTzParam` into
 * `timezoneOffsetSchema` rejects a missing value with a 400 rather than
 * silently bucketing days in UTC. The bounds come from that same schema. A
 * route whose schema accepts the null uses {@link optionalTzParam} instead.
 */
export const tzParam: Parameter = {
  name: 'tz',
  in: 'query',
  required: true,
  description:
    "Timezone offset in minutes, as JavaScript's `Date.getTimezoneOffset()` reports it (UTC minus local, so UTC+7 is `-420`). Decides which instants fall on which calendar day. Missing or non-numeric is a 400 — there is no fallback to a stored timezone.",
  schema: fromZod(timezoneOffsetSchema),
};

/**
 * For a route whose tz schema is nullable (today, only the nutrition
 * overview): a missing or non-numeric `tz` becomes null, which selects UTC
 * day bucketing rather than a 400.
 */
export const optionalTzParam: Parameter = {
  ...tzParam,
  required: false,
  description:
    "Timezone offset in minutes, as JavaScript's `Date.getTimezoneOffset()` reports it (UTC minus local, so UTC+7 is `-420`). Decides which instants fall on which calendar day. Optional: missing or non-numeric buckets days in UTC.",
};

export const limitParam = (max: number, note: string): Parameter => ({
  name: 'limit',
  in: 'query',
  required: false,
  description: note,
  schema: { type: 'integer', minimum: 1, maximum: max },
});

export const pathParam = (name: string, description: string): Parameter => ({
  name,
  in: 'path',
  required: true,
  description,
  schema: { type: 'string' },
});
