import { heatmapQuerySchema } from '@/lib/api/contracts/dashboard';
import {
  importWeightsSchema,
  recordStepsSchema,
  removeWeightsSchema,
} from '@/lib/api/contracts/health-sync/health-sync';
import {
  weightLogSchema,
  weightSummaryQuerySchema,
} from '@/lib/api/contracts/weight';
import {
  authed,
  dateParam,
  fromZod,
  type PathItem,
  pathParam,
  PAYLOAD_TOO_LARGE_ERROR,
  ref,
  tzParam,
} from '@/lib/api/openapi/components';
import { array, object, uuid } from '@/lib/api/openapi/json-shape';

const TAGS = ['Tracking'];

const windowParam = (
  name: 'from' | 'to',
  description: string,
  format: 'date' | 'date-time'
) => ({
  name,
  in: 'query' as const,
  required: true,
  description,
  schema: { type: 'string' as const, format },
});

/** The dashboard aggregate, and weight. */
export const TRACKING_PATHS: Record<string, PathItem> = {
  '/api/v1/dashboard': {
    get: authed({
      operationId: 'getDashboard',
      summary: 'The whole dashboard in one request',
      description:
        'Collapses four calls — profile, day, weight summary, adherence heatmap — into one round-trip. Each slice is byte-identical to its standalone endpoint, so a client can seed four caches from this one response. Ranges are fixed to what the dashboard renders: weight 30 days, heatmap 90.',
      tags: TAGS,
      parameters: [dateParam, tzParam],
      ok: ref('DashboardBundle'),
    }),
  },

  '/api/v1/dashboard/heatmap': {
    get: authed({
      operationId: 'getAdherenceHeatmap',
      summary: 'Calorie-adherence grid',
      description:
        'One cell per day: whether it was logged, and how close intake came to the target. Under-logged days are marked `partial` and carry a null `ratio` rather than being graded as poor adherence — a day you forgot to log is not a day you overate.',
      tags: TAGS,
      parameters: [
        {
          name: 'range',
          in: 'query',
          required: true,
          description: 'Window to render.',
          schema: fromZod(heatmapQuerySchema.shape.range),
        },
        tzParam,
      ],
      ok: ref('Heatmap'),
    }),
  },

  '/api/v1/weight': {
    post: authed({
      operationId: 'logWeight',
      summary: 'Log a weight',
      description:
        'Records a weight for a date. Logging the same date twice replaces the earlier value rather than adding a second one.',
      tags: TAGS,
      extraErrors: PAYLOAD_TOO_LARGE_ERROR,
      body: fromZod(weightLogSchema),
      ok: ref('WeightSummary'),
      okDescription: 'The refreshed summary, so a client need not re-fetch.',
    }),
  },

  '/api/v1/weight/{loggedDate}': {
    delete: authed({
      operationId: 'deleteWeight',
      summary: 'Delete a logged weight',
      description: 'Removes the weight entry for one date.',
      tags: TAGS,
      parameters: [pathParam('loggedDate', 'The date to clear, `YYYY-MM-DD`.')],
      ok: ref('Acknowledgement'),
    }),
  },

  '/api/v1/weight/summary': {
    get: authed({
      operationId: 'getWeightSummary',
      summary: 'Weight trend over a range',
      description:
        'The weight series plus the trend the clients draw. The projection is computed server-side so web and mobile never disagree about the forecast, and `canProject` is false when there is too little data for it to mean anything.',
      tags: TAGS,
      parameters: [
        {
          name: 'range',
          in: 'query',
          required: true,
          description:
            'The last N days ending today, 1 to 371, as `30d` or `371d`. No `year`, unlike the heatmap.',
          schema: fromZod(weightSummaryQuerySchema.shape.range),
        },
        tzParam,
      ],
      ok: ref('WeightSummary'),
    }),
  },
  '/api/v1/health-sync/meals': {
    get: authed({
      operationId: 'listHealthMeals',
      summary: 'Meals to write to the phone’s health store',
      description:
        'Every saved meal eaten in a window of at most 32 days, with only the nutrients it has. `version` rises with each edit, so a client can tell which entries in Apple Health or Health Connect are out of date. Micronutrients are Premium and left out for an account without it.',
      tags: TAGS,
      parameters: [
        windowParam('from', 'First instant of the window.', 'date-time'),
        windowParam('to', 'First instant after the window.', 'date-time'),
      ],
      ok: object({
        meals: array(
          object({
            id: uuid,
            name: { type: 'string' },
            loggedAt: { type: 'string', format: 'date-time' },
            version: { type: 'integer' },
            nutrients: {
              type: 'object',
              additionalProperties: { type: 'number' },
            },
          })
        ),
      }),
    }),
  },

  '/api/v1/health-sync/weights': {
    get: authed({
      operationId: 'listTypedWeights',
      summary: 'Weights typed in Kallo',
      description:
        'The weights to write to the phone’s health store. Weights that came from it are left out, so nothing is written back twice.',
      tags: TAGS,
      parameters: [
        windowParam('from', 'First day, `YYYY-MM-DD`.', 'date'),
        windowParam('to', 'Last day, `YYYY-MM-DD`.', 'date'),
      ],
      ok: object({
        weights: array(
          object({
            loggedDate: { type: 'string', format: 'date' },
            weightKg: { type: 'number' },
          })
        ),
      }),
    }),
    post: authed({
      operationId: 'importWeights',
      summary: 'Save weights read from the phone’s health store',
      description:
        'One reading per day. A weight typed in Kallo for the same day is kept, and so is a later reading. A reading from before the last time the person typed a weight in their profile shows in the history and never becomes the current weight.',
      tags: TAGS,
      extraErrors: PAYLOAD_TOO_LARGE_ERROR,
      body: fromZod(importWeightsSchema),
      ok: object({ changed: { type: 'integer' } }),
      okDescription: 'How many days were added or changed.',
    }),
    delete: authed({
      operationId: 'removeImportedWeights',
      summary: 'Drop weights deleted in the phone’s health store',
      description:
        'Removes the days that still hold one of these readings. Ids Kallo does not know, and days typed over since, are left alone.',
      tags: TAGS,
      extraErrors: PAYLOAD_TOO_LARGE_ERROR,
      body: fromZod(removeWeightsSchema),
      ok: object({ changed: { type: 'integer' } }),
      okDescription: 'How many days were removed.',
    }),
  },

  '/api/v1/health-sync/steps': {
    post: authed({
      operationId: 'recordSteps',
      summary: 'Save daily step totals',
      description:
        'The phone’s own total for each day. Sending a day again replaces it.',
      tags: TAGS,
      extraErrors: PAYLOAD_TOO_LARGE_ERROR,
      body: fromZod(recordStepsSchema),
      ok: ref('Acknowledgement'),
    }),
  },
};
