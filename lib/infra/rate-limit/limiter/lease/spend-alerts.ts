import { reportError } from '@/lib/infra/telemetry/monitoring/report-error';
import { toMicroUsd } from './release';
import {
  AI_SPEND_DAILY_LIMIT_USD,
  aiSpendWarningPercents,
} from './spend-limits';

let trippedDay: string | undefined;
let warned: { day: string; percent: number } | undefined;

export function resetSpendAlertsForTests() {
  trippedDay = undefined;
  warned = undefined;
}

export function alertBrakeTripped(day: string) {
  if (trippedDay === day) return;
  trippedDay = day;

  const error = new Error(
    `AI spend brake tripped: $${AI_SPEND_DAILY_LIMIT_USD} reached on ${day} (UTC). Every AI call is refused until the next UTC day.`
  );
  error.name = 'AiSpendBrakeTripped';
  console.error(`[ai-spend-brake] ${error.message}`);
  reportError(error, '[ai-spend-brake]', {
    fingerprint: ['ai-spend-brake', day],
  });
}

export function warnOnSpendLevel(day: string, spentMicroUsd: number) {
  const limitMicroUsd = toMicroUsd(AI_SPEND_DAILY_LIMIT_USD);
  const percent = aiSpendWarningPercents.find(
    (level) => spentMicroUsd * 100 >= limitMicroUsd * level
  );
  if (percent === undefined) return;
  if (warned?.day === day && warned.percent >= percent) return;
  warned = { day, percent };

  const error = new Error(
    `AI spend passed ${percent}% of the $${AI_SPEND_DAILY_LIMIT_USD} daily limit on ${day} (UTC). At 100% every AI call is refused until the next UTC day.`
  );
  error.name = 'AiSpendWarning';
  console.error(`[ai-spend-brake] ${error.message}`);
  reportError(error, '[ai-spend-brake]', {
    fingerprint: ['ai-spend-warning', day, String(percent)],
  });
}
