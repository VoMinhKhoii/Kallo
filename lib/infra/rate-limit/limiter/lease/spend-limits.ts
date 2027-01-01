export const AI_SPEND_DAILY_LIMIT_USD = 50;

export const aiSpendWarningPercents = [80, 50] as const;

/**
 * What a call reserves before it runs, swapped for its real cost when it
 * ends. Sized so a call almost never costs more than it reserved: a meal is
 * about $0.005 to $0.010 on average, and $0.03 covers a big one with rescue
 * runs. A call that dies before settling keeps its estimate counted.
 */
export const aiSpendEstimatesUsd = {
  /** `/api/analyze-meal`, cheat mode included; dish rescue runs inside it. */
  meal: 0.03,
  /** Nutrition-label OCR, web action and REST route alike. */
  labelOcr: 0.02,
  voice: 0.005,
} as const;

export type AiSpendKind = keyof typeof aiSpendEstimatesUsd;
