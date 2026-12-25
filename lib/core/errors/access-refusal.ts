import { ApiError } from '@/lib/core/errors/client';

const REFUSAL_STATUSES = new Set([401, 403, 404]);

export function isAccessRefused(error: unknown): boolean {
  return error instanceof ApiError && REFUSAL_STATUSES.has(error.status);
}
