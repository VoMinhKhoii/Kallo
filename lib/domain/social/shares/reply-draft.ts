import { ApiError, writeOutcomeUnknown } from '@/lib/core/errors/client';

export const REPLY_MAX_LENGTH = 500;
export const REPLY_COUNTER_FROM = 450;

export function replyLength(body: string): number {
  return body.trim().length;
}

export function replyFits(body: string): boolean {
  const length = replyLength(body);
  return length > 0 && length <= REPLY_MAX_LENGTH;
}

export function isUnconfirmedReplyFailure(error: unknown): boolean {
  return !(error instanceof ApiError) || writeOutcomeUnknown(error.status);
}
