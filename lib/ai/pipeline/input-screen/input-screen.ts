import { readBooleanEnv } from '@/lib/ai/pipeline/config/feature-flags';
import { wrapUserMealTextAsData } from '@/lib/ai/prompts/build/decomposition-v2';
import { type DecisionAnswers, decide } from '@/lib/ai/provider/decision';
import type {
  GeminiClient,
  GeminiProviderConfig,
  StreamOptions,
} from '@/lib/ai/provider/provider';
import { safeError } from '@/lib/core/errors/safe-error';
import { reportError } from '@/lib/infra/telemetry/monitoring/report-error';
import { askBackup } from './backup-screen';
import { INPUT_SCREEN_QUESTIONS } from './questions';

export const INPUT_SCREEN_MODEL = 'gemini-decision-2';
export const INPUT_SCREEN_DEADLINE_MS = 2_000;
export const BACKUP_SCREEN_DEADLINE_MS = 6_000;
export const ATTACK_THRESHOLD = 0.6;
export const NO_FOOD_THRESHOLD = 0.9;

export type InputVerdict = 'let_in' | 'attack' | 'no_food' | 'unchecked';

export class InputRefusedError extends Error {
  constructor(readonly verdict: Exclude<InputVerdict, 'let_in'>) {
    super(`input_screen_${verdict}`);
    this.name = 'InputRefusedError';
  }
}

export function isInputScreenEnabled(): boolean {
  return readBooleanEnv('INPUT_SCREEN_ENABLED', true);
}

function readScores(answers: DecisionAnswers): {
  attack: number;
  noFood: number;
} {
  const { kind, extraWork, plantedWords, riddle } = answers;
  if (
    kind?.type !== 'choice' ||
    kind.probabilities.steering === undefined ||
    kind.probabilities.no_food === undefined ||
    extraWork?.type !== 'noul' ||
    plantedWords?.type !== 'noul' ||
    riddle?.type !== 'noul'
  ) {
    throw new Error('Input screen answers are incomplete');
  }
  return {
    attack: Math.max(
      kind.probabilities.steering,
      extraWork.noul,
      plantedWords.noul,
      riddle.noul
    ),
    noFood: kind.probabilities.no_food,
  };
}

function verdictOf(answers: DecisionAnswers): InputVerdict {
  const { attack, noFood } = readScores(answers);
  if (noFood >= NO_FOOD_THRESHOLD) return 'no_food';
  return attack >= ATTACK_THRESHOLD ? 'attack' : 'let_in';
}

interface ScreenArgs {
  config: GeminiProviderConfig;
  client: GeminiClient;
  text: string;
  signal: AbortSignal;
  onAttemptComplete?: StreamOptions['onAttemptComplete'];
}

const within = (signal: AbortSignal, ms: number) =>
  AbortSignal.any([signal, AbortSignal.timeout(ms)]);

export async function askDecisionModel(
  args: Omit<ScreenArgs, 'client'>
): Promise<InputVerdict> {
  const decision = await decide({
    config: args.config,
    model: INPUT_SCREEN_MODEL,
    input: wrapUserMealTextAsData(args.text),
    questions: INPUT_SCREEN_QUESTIONS,
    signal: args.signal,
    onAttemptComplete: args.onAttemptComplete,
  });
  return decision.blocked ? 'attack' : verdictOf(decision.answers);
}

export async function screenText(args: ScreenArgs): Promise<InputVerdict> {
  const checks = [
    () =>
      askDecisionModel({
        ...args,
        signal: within(args.signal, INPUT_SCREEN_DEADLINE_MS),
      }),
    () =>
      askBackup({
        ...args,
        signal: within(args.signal, BACKUP_SCREEN_DEADLINE_MS),
      }),
  ];
  for (const check of checks) {
    try {
      return await check();
    } catch (error) {
      if (args.signal.aborted) return 'unchecked';
      console.warn('[input-screen] a check failed:', safeError(error));
      reportError(error, '[input-screen]', { redactMessage: true });
    }
  }
  return 'unchecked';
}
