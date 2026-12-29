import { nullableString, object, uuid } from '@/lib/api/openapi/json-shape';

export const onboardingProfile = object(
  {
    userId: uuid,
    weightKg: nullableString,
    heightCm: { type: ['integer', 'null'] },
    age: { type: ['integer', 'null'] },
    biologicalSex: nullableString,
    activityLevel: nullableString,
    tdeeKcal: { type: ['integer', 'null'] },
    goal: nullableString,
    aggression: nullableString,
    carbSplit: nullableString,
    calorieTarget: { type: ['integer', 'null'] },
    proteinTargetG: { type: ['integer', 'null'] },
    carbsTargetG: { type: ['integer', 'null'] },
    fatTargetG: { type: ['integer', 'null'] },
    countryOfOrigin: nullableString,
    countryOfResidence: nullableString,
    preferredLocale: nullableString,
    weekStartsOn: {
      type: ['integer', 'null'],
      enum: [0, 1, 6, null],
      description:
        'First day of the week the user chose: 0 Sunday, 1 Monday, 6 Saturday. Null follows countryOfResidence.',
    },
    oilUsage: nullableString,
    defaultRicePortion: nullableString,
    defaultProteinPortion: nullableString,
    brothConsumption: nullableString,
    onboardingStep: { type: 'integer' },
    onboardingCompletedAt: { type: ['string', 'null'], format: 'date-time' },
    onboardingMinimizedAt: { type: ['string', 'null'], format: 'date-time' },
    autoShareToCircle: { type: 'boolean' },
    autoShareUpdatedAt: { type: ['string', 'null'], format: 'date-time' },
    shouldAskAutoShare: { type: 'boolean' },
    aiProcessingConsentedAt: {
      type: ['string', 'null'],
      format: 'date-time',
      description:
        'When the user agreed to send meal text, scanned photos and ingredient search text to the third-party AI; null until they agree (or after they withdraw). AI endpoints answer 403 ai_consent_required while null.',
    },
  },
  ['userId', 'onboardingStep']
);
