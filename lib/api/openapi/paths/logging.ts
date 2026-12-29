import { logBarcodeMealSchema } from '@/lib/api/contracts/barcode';
import {
  markDayCompleteSchema,
  skipDaySchema,
  voiceAccess,
  voiceOwner,
  voiceRequest,
  voiceResult,
} from '@/lib/api/contracts/meals';
import {
  AI_CONSENT_REQUIRED_ERROR,
  authed,
  dateParam,
  errorResponse,
  fromZod,
  limitParam,
  MEAL_ID_CONFLICT_ERROR,
  type Parameter,
  type PathItem,
  PAYLOAD_TOO_LARGE_ERROR,
  ref,
  tzParam,
} from '@/lib/api/openapi/components';

const TAGS = ['Logging'];

const codeParam: Parameter = {
  name: 'code',
  in: 'query',
  required: true,
  description: 'The barcode digits as scanned (EAN-8, EAN-13 or UPC-A).',
  schema: { type: 'string' },
};

/** The day view, and the two non-AI ways of getting food into it. */
export const LOGGING_PATHS: Record<string, PathItem> = {
  '/api/v1/logging/voice': {
    get: authed({
      operationId: 'getVoiceAccess',
      summary:
        'Check paid voice access before asking for microphone permission',
      description:
        'Returns the current account, whether to offer an optional recording review, and the reviewEpoch to echo unchanged when submitting this clip. Free and complimentary-only accounts receive 402.',
      tags: TAGS,
      ok: fromZod(voiceAccess),
    }),
    post: authed({
      operationId: 'transcribeMeal',
      summary: 'Turn a short recording into editable meal text',
      description:
        'Premium only. Requires AI consent and express permission for this recording to go to Google Vertex AI in the US. Share for review only if an adult separately opts in to replace their previous sample. This only returns a draft. Review it before submitting for analysis.',
      tags: TAGS,
      body: fromZod(voiceRequest),
      bodyDescription:
        'The current account ID, disclosure version, reviewEpoch from the access check, review choice and 0.5 to 20 seconds of base64 signed little-endian 16-bit mono PCM at 16 kHz.',
      ok: fromZod(voiceResult),
      okDescription:
        'Reviewable text and whether an optional recording was saved for review.',
      extraErrors: {
        ...AI_CONSENT_REQUIRED_ERROR,
        ...PAYLOAD_TOO_LARGE_ERROR,
        '422': errorResponse('No speech detected (VOICE_NO_SPEECH).'),
        '503': errorResponse(
          'The spend guard or transcription service is unavailable.'
        ),
      },
    }),
    delete: authed({
      operationId: 'deleteVoiceReview',
      summary: 'Remove the optional voice sample',
      description:
        'Deletes the signed-in user’s shared recording and transcript, including pending review requests. Available on every plan.',
      tags: TAGS,
      body: fromZod(voiceOwner),
      ok: ref('Acknowledgement'),
      extraErrors: PAYLOAD_TOO_LARGE_ERROR,
    }),
  },
  '/api/v1/logging/day': {
    get: authed({
      operationId: 'getLoggingDay',
      summary: 'One day of logging',
      description:
        'Meals, totals and targets for a single calendar day — everything the logging screen renders in one request.',
      tags: TAGS,
      parameters: [dateParam, tzParam],
      ok: ref('LoggingDay'),
    }),
  },

  '/api/v1/logging/day/complete': {
    post: authed({
      operationId: 'markDayComplete',
      summary: 'Attest that a day is fully logged',
      description:
        "Marks a day — a past one, or today — as everything the user actually ate, so it rejoins trends at its real logged calories instead of being held out as under-logged, and that day's meal reminders stop. One-way: there is no un-marking, and re-sending the same day is a no-op rather than an error. Rejects a day that has not started in the user's timezone, and a day with no meals.",
      tags: TAGS,
      body: fromZod(markDayCompleteSchema),
      ok: ref('Acknowledgement'),
      extraErrors: PAYLOAD_TOO_LARGE_ERROR,
    }),
  },

  '/api/v1/logging/day/skip': {
    post: authed({
      operationId: 'skipDay',
      summary: 'Stop asking about an under-logged day',
      description:
        "Records that the user does not want to finish a past day. The day stays out of every average, as an unconfirmed day does, and is no longer asked about: the heatmap answers it with `skipped: true` and the next morning's reminder leaves it alone. Marking the day complete, or logging enough for it to count, wins over the skip. Re-sending the same day is a no-op. Rejects a day that is not over in the user's timezone, and a day with no meals.",
      tags: TAGS,
      body: fromZod(skipDaySchema),
      ok: ref('Acknowledgement'),
      extraErrors: PAYLOAD_TOO_LARGE_ERROR,
    }),
  },

  '/api/v1/ingredients/search': {
    get: authed({
      operationId: 'searchIngredients',
      summary: 'Search the food-composition tables',
      description:
        'Full-text search over the reference data behind every estimate: the Vietnam National Food Composition Table 2007, plus FAO and USDA. Results are per-100g composition rows, not user data. This is the lookup step of manual logging.',
      tags: [...TAGS, 'Reference data'],
      parameters: [
        {
          name: 'q',
          in: 'query',
          required: true,
          description:
            'Search text. Vietnamese diacritics are significant and are not stripped.',
          schema: { type: 'string', minLength: 1 },
        },
        limitParam(50, 'How many matches to return.'),
      ],
      ok: ref('IngredientSearchResults'),
    }),
  },

  '/api/v1/barcode/search': {
    get: authed({
      operationId: 'searchBarcode',
      summary: 'Look up a packaged product by barcode',
      description:
        'Resolves a scanned barcode to a product and its label figures, per 100 of `amountUnit` (`g`, or `ml` for drinks). `imageUrl` is a path on this API, never a third-party URL. Fiber, sodium and `micronutrients` are Premium: they are `null` for an account without it, though meals logged from the product still keep them. Returns 404 when the code is not in the database — nothing is invented for an unknown product.',
      tags: TAGS,
      parameters: [codeParam],
      ok: ref('Acknowledgement'),
      okDescription: 'The matched product and its per-serving nutrition.',
    }),
  },

  '/api/v1/barcode/log': {
    post: authed({
      operationId: 'logBarcodeMeal',
      summary: 'Log a scanned product',
      description:
        'Saves a barcode match as a meal. Figures come straight from the product label, so no estimation is involved.',
      tags: TAGS,
      extraErrors: { ...PAYLOAD_TOO_LARGE_ERROR, ...MEAL_ID_CONFLICT_ERROR },
      body: fromZod(logBarcodeMealSchema),
      ok: ref('MealWriteResult'),
    }),
  },
};
