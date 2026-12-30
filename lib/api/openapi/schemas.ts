import type { JsonSchema } from '@/lib/api/openapi/components';
import { EXPORT_SCHEMAS } from '@/lib/api/openapi/export-shapes';
import { RESPONSE_SCHEMAS } from '@/lib/api/openapi/schema-shapes';
import { ERROR_CODES } from '@/lib/core/errors/codes';

/**
 * Named response schemas.
 *
 * The detailed application response shapes live in `schema-shapes.ts`; this
 * file owns the protocol-level schemas and composes the complete components
 * map exported by the OpenAPI document.
 */

const string = (description: string): JsonSchema => ({
  type: 'string',
  description,
});
const number = (description: string): JsonSchema => ({
  type: 'number',
  description,
});

export const SCHEMAS: Record<string, JsonSchema> = {
  Error: {
    type: 'object',
    required: ['error'],
    additionalProperties: false,
    description:
      'The shared API error envelope. `code` is stable, `message` is human-facing, and `resolution` is the next machine-actionable step.',
    properties: {
      error: {
        type: 'object',
        required: ['code', 'status', 'retryable', 'message', 'resolution'],
        properties: {
          code: {
            type: 'string',
            description: 'Stable error identifier.',
            enum: [...ERROR_CODES],
          },
          status: { type: 'integer', description: 'Mirrors the HTTP status.' },
          retryable: {
            type: 'boolean',
            description:
              'Whether retrying the identical request can succeed. `false` means fix the request or the session first.',
          },
          message: string('Human-readable explanation.'),
          resolution: string(
            'Machine-actionable next step that does not require parsing the message.'
          ),
          feature: string(
            'Present only on `feature_locked`: the gated feature.'
          ),
          reason: string(
            'On `feature_locked`: why it is gated. On the analyze-meal `RATE_LIMITED`: `daily_limit` when the user’s daily AI analyses are used up.'
          ),
          memberId: {
            type: 'string',
            format: 'uuid',
            description:
              'Present only on `CIRCLE_LIMIT_REACHED` from creating a group or adding members: the submitted member who has no room for another group.',
          },
        },
      },
    },
  },

  HealthCheck: {
    type: 'object',
    required: ['ok', 'service'],
    description:
      'Liveness. `ok` folds in a set of schema invariants the deploy gate checks; which one failed is recorded server-side rather than published, so the response cannot be used to map the schema.',
    properties: {
      ok: { type: 'boolean', description: 'True when every check passed.' },
      service: { type: 'string', enum: ['kallo'] },
      error: string('Present when the probe itself failed.'),
    },
  },

  WaitlistSignupResponse: {
    type: 'object',
    required: ['ok'],
    additionalProperties: false,
    description:
      'Deliberately content-free: identical whether the address is new, already pending, or already confirmed, so the endpoint cannot be used to test whether someone is on the list.',
    properties: { ok: { type: 'boolean', enum: [true] } },
  },

  InvitePreview: {
    type: 'object',
    required: ['inviter', 'status', 'signedOut'],
    description:
      'Preview of a friend-invite link. A blocked edge returns the same 404 as an invalid slug — the payload never reveals that a block exists.',
    properties: {
      inviter: { $ref: '#/components/schemas/PublicProfile' },
      status: {
        type: 'string',
        enum: ['self', 'accepted', 'none'],
        description:
          '`self` — your own link. `accepted` — already connected. `none` — connectable.',
      },
      signedOut: {
        type: 'boolean',
        description: 'True when the viewer has no session.',
      },
    },
  },

  WeightSummary: {
    type: 'object',
    description:
      'Weight over a range, plus the trend the clients render. `weights` and `weightDates` are parallel arrays of the same length and order.',
    required: ['range', 'weights', 'weightDates', 'currentWeight'],
    properties: {
      range: { type: 'string', description: 'The range asked for.' },
      weights: {
        type: 'array',
        items: { type: 'number' },
        description: 'Kilograms.',
      },
      weightDates: {
        type: 'array',
        items: { type: 'string', format: 'date' },
        description: '`YYYY-MM-DD`, parallel to `weights`.',
      },
      currentWeight: number(
        'Latest weigh-in in kg, or the profile or input default.'
      ),
      currentWeightDate: {
        type: ['string', 'null'],
        format: 'date',
        description:
          'Date of the latest weigh-in, even outside the range. Null for a default.',
      },
      todayWeight: {
        type: ['number', 'null'],
        description: "Today's weight if logged.",
      },
      weightPlaceholder: number('Suggested value for an empty weight input.'),
      daysLogged: { type: 'integer' },
      periodStartWeight: number('Weight at the start of the range, kg.'),
      expectedEndWeight: number('Target weight at the end of the range, kg.'),
      goalDirection: { type: 'string', enum: ['up', 'down', 'flat'] },
      periodElapsedDays: { type: ['integer', 'null'] },
      projectedEndWeight: number('Server-computed forecast, kg.'),
      canProject: {
        type: 'boolean',
        description:
          'False when there is too little data for the forecast to mean anything.',
      },
    },
  },

  Heatmap: {
    type: 'object',
    required: ['cells', 'monthHeaders'],
    additionalProperties: false,
    description:
      'Calorie-adherence grid backing the dashboard consistency view.',
    properties: {
      cells: {
        type: 'array',
        items: {
          type: 'array',
          items: {
            type: 'object',
            required: ['date', 'ratio', 'consumedRatio', 'calories', 'status'],
            additionalProperties: false,
            properties: {
              date: { type: 'string', format: 'date' },
              ratio: {
                type: ['number', 'null'],
                description:
                  'Adherence ratio for colour grading; null on partial days.',
              },
              consumedRatio: {
                type: ['number', 'null'],
                description:
                  'Calories ÷ target, never gated by the partial rule.',
              },
              calories: {
                type: ['number', 'null'],
                description: 'Kcal logged that day; null when none.',
              },
              status: {
                type: 'string',
                enum: ['logged', 'partial', 'unlogged', 'future', 'outside'],
              },
              hasCheatMeal: { type: 'boolean' },
              skipped: {
                type: 'boolean',
                description:
                  'True on a partial day the user skipped: do not ask about it.',
              },
            },
          },
        },
      },
      monthHeaders: {
        type: 'array',
        items: {
          type: 'object',
          required: ['month', 'monthIndex', 'startColumn', 'span'],
          additionalProperties: false,
          properties: {
            month: string('English short name.'),
            monthIndex: { type: 'integer', minimum: 1, maximum: 12 },
            startColumn: { type: 'integer' },
            span: { type: 'integer' },
          },
        },
      },
    },
  },

  DashboardBundle: {
    type: 'object',
    description:
      'The four dashboard payloads in one response. Each slice is byte-identical to its standalone endpoint, so a client can seed four caches from one round-trip.',
    properties: {
      profile: {
        oneOf: [
          { $ref: '#/components/schemas/OnboardingProfile' },
          { type: 'null' },
        ],
        description: 'Null for a user who never finished onboarding.',
      },
      day: { $ref: '#/components/schemas/LoggingDay' },
      weightSummary: { $ref: '#/components/schemas/WeightSummary' },
      heatmap: { $ref: '#/components/schemas/Heatmap' },
    },
  },

  IngredientSearchResults: {
    type: 'object',
    required: ['results'],
    description:
      'Matches from the food-composition tables (Vietnam National Food Composition Table 2007, FAO, USDA).',
    properties: {
      results: {
        type: 'array',
        items: { $ref: '#/components/schemas/IngredientSearchResult' },
      },
    },
  },
  ...RESPONSE_SCHEMAS,
  ...EXPORT_SCHEMAS,
  MealList: {
    type: 'array',
    items: { $ref: '#/components/schemas/Meal' },
    description: 'Meals for the requested day.',
  },
};
