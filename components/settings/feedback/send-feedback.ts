import type { SubmitFeedbackInput } from '@/lib/api/contracts/feedback';
import { writeOutcomeUnknown } from '@/lib/core/errors/client';

type SendProblem =
  | 'uploadError'
  | 'rateLimitError'
  | 'unconfirmedError'
  | 'error';

export type FeedbackProblem = SendProblem | 'screenshotTooLarge';

export async function uploadScreenshot(file: File): Promise<string | null> {
  const body = new FormData();
  body.append('file', file);
  try {
    const res = await fetch('/api/v1/feedback/screenshot', {
      method: 'POST',
      body,
    });
    if (!res.ok) return null;
    const { path } = (await res.json()) as { path: string };
    return path;
  } catch (error) {
    console.error('Failed to upload feedback screenshot:', error);
    return null;
  }
}

async function errorCode(res: Response): Promise<string | undefined> {
  const body = (await res.json().catch(() => null)) as {
    error?: { code?: string };
  } | null;
  return body?.error?.code;
}

export async function submitReport(
  report: SubmitFeedbackInput
): Promise<SendProblem | null> {
  try {
    const res = await fetch('/api/v1/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(report),
    });
    if (res.ok) return null;
    if (writeOutcomeUnknown(res.status)) return 'unconfirmedError';
    return (await errorCode(res)) === 'RATE_LIMITED'
      ? 'rateLimitError'
      : 'error';
  } catch (error) {
    console.error('Failed to submit feedback:', error);
    return 'unconfirmedError';
  }
}
