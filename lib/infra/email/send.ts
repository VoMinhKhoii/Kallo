import { withDeadline } from '@/lib/core/async/with-deadline';
import { AppError } from '@/lib/core/errors/app-error';
import { Errors } from '@/lib/core/errors/catalog';
import { reportError } from '@/lib/infra/telemetry/monitoring/report-error';
import type { OutboundEmail, ProviderSendResponse } from './client';
import { EMAIL_SEND_TIMEOUT_MS, fromAddress, replyToAddress } from './config';
import { type EmailProvider, providerChain } from './providers';
import { applyTemplateOverride } from './template-overrides';
import type { TemplateRef } from './templates/ref';

/** What every template in lib/email/templates returns. */
export interface EmailMessage {
  subject: string;
  html: string;
  /** Plain-text alternative — required, not optional: a missing text/plain
   *  part is one of the strongest spam signals there is. */
  text: string;
  template?: TemplateRef;
}

export interface SendEmailInput {
  to: string;
  message: EmailMessage;
}

export interface SendEmailResult {
  /** Provider message id; null when sending was skipped, or when the
   *  provider had not answered by the deadline. */
  id: string | null;
  /** True when no API token was configured and nothing was actually sent. */
  skipped: boolean;
}

class SendDeadline extends Error {}

export class EmailProviderUnreachableError extends AppError {
  constructor(cause: unknown) {
    super('INTERNAL', 500, true, 'Could not reach the email provider.', cause);
    this.name = 'EmailProviderUnreachableError';
  }
}

type Attempt =
  | { kind: 'answered'; response: ProviderSendResponse }
  | { kind: 'late' }
  | { kind: 'unreachable'; cause: unknown };

/** Statuses worth retrying: throttling, refused credentials and provider-side
 *  failures. */
function isRetryableStatus(status: number): boolean {
  return [401, 403, 408, 429].includes(status) || status >= 500;
}

/** Why a send failed, or null when the provider took it. */
function failureOf(response: ProviderSendResponse): string | null {
  if (!response.success) {
    const detail = response.errors.map((e) => `${e.code} ${e.message}`);
    return `HTTP ${response.status}: ${detail.join('; ') || 'no error body'}`;
  }
  if (response.undeliverable.length > 0) {
    return 'refused by the recipient, or the address is on the suppression list';
  }
  return null;
}

function watchLateOutcome(
  provider: EmailProvider,
  subject: string,
  pending: Promise<ProviderSendResponse>
): void {
  console.warn(
    `[email] "${subject}" not answered by ${provider.label} within the deadline; counting it as sent`
  );
  pending.then(
    (late) => {
      const failure = failureOf(late);
      if (failure) {
        console.error(
          `[email] "${subject}" failed after the deadline (${provider.label}): ${failure}`
        );
        reportError(
          new Error(`send failed after the deadline: ${failure}`),
          '[email]'
        );
      }
    },
    (error: unknown) => {
      console.error(
        `[email] "${subject}" failed after the deadline (${provider.label}):`,
        error
      );
      reportError(error, '[email]');
    }
  );
}

async function attempt(
  provider: EmailProvider,
  email: OutboundEmail,
  waitMs: number
): Promise<Attempt> {
  const pending = provider.post(email);
  try {
    const response = await withDeadline(
      pending,
      waitMs,
      () => new SendDeadline()
    );
    return { kind: 'answered', response };
  } catch (cause) {
    if (cause instanceof SendDeadline) {
      watchLateOutcome(provider, email.subject, pending);
      return { kind: 'late' };
    }
    return { kind: 'unreachable', cause };
  }
}

function worthFallingBack(outcome: Attempt): boolean {
  if (outcome.kind === 'unreachable') return true;
  return (
    outcome.kind === 'answered' &&
    !outcome.response.success &&
    isRetryableStatus(outcome.response.status)
  );
}

function settle(outcome: Attempt, subject: string): SendEmailResult {
  if (outcome.kind === 'late') return { id: null, skipped: false };
  if (outcome.kind === 'unreachable') {
    throw new EmailProviderUnreachableError(outcome.cause);
  }
  const { response } = outcome;
  const failure = failureOf(response);
  if (failure) {
    console.error(`[email] "${subject}" failed: ${failure}`);
    if (!response.success && isRetryableStatus(response.status)) {
      throw Errors.rateLimited('Email provider is busy. Please try again.');
    }
    throw Errors.internal(new Error(failure), 'Could not send the email.');
  }
  return { id: response.messageId, skipped: false };
}

/**
 * Send one transactional email through the providers in `providers.ts`, in
 * `EMAIL_PROVIDER_ORDER` (default SES, Cloudflare, Resend), moving to the next
 * when one is throttled, over its quota, unreachable or refuses our
 * credentials. An edited template
 * from the admin console replaces the built-in one (`template-overrides.ts`).
 *
 * Deliberately forgiving about configuration: with no provider configured the
 * call is a logged no-op rather than a throw, so local dev and the test suite
 * exercise the surrounding flow without a provider account.
 *
 * Failures surface as `AppError`s so `handleRouteError` renders them with the
 * right status, and so the auth hook can tell Supabase which failures are
 * worth retrying.
 *
 * A provider that has not answered may still have taken the email, so at the
 * deadline it counts as handed over and no other provider is tried. The
 * request keeps running (an aborted request is a cancelled send at Cloudflare)
 * and its outcome is logged when it lands. Cloudflare takes 1–3 s, 7 s at
 * worst, against the auth hook's 5 s budget.
 */
export async function sendEmail({
  to,
  message: draft,
}: SendEmailInput): Promise<SendEmailResult> {
  const chain = providerChain();
  const [first, ...fallbacks] = chain;
  if (!first) {
    console.warn(
      `[email] no email provider configured; skipping "${draft.subject}" to ${to}`
    );
    return { id: null, skipped: true };
  }

  const message = await applyTemplateOverride(draft);

  const email: OutboundEmail = {
    from: fromAddress(),
    to,
    replyTo: replyToAddress(),
    subject: message.subject,
    html: message.html,
    text: message.text,
  };
  const startedAt = Date.now();
  let provider = first;
  let outcome = await attempt(provider, email, EMAIL_SEND_TIMEOUT_MS);
  for (const next of fallbacks) {
    const remainingMs = EMAIL_SEND_TIMEOUT_MS - (Date.now() - startedAt);
    if (!worthFallingBack(outcome) || remainingMs <= 0) break;
    console.warn(
      `[email] "${message.subject}" refused by ${provider.label}; sending through ${next.label}`
    );
    provider = next;
    outcome = await attempt(provider, email, remainingMs);
  }
  return settle(outcome, message.subject);
}
