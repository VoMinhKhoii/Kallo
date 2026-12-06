import { withDeadline } from '@/lib/core/async/with-deadline';
import { Errors } from '@/lib/core/errors/catalog';
import { reportError } from '@/lib/infra/telemetry/monitoring/report-error';
import {
  type OutboundEmail,
  type ProviderSendResponse,
  postEmail,
} from './client';
import {
  EMAIL_SEND_TIMEOUT_MS,
  emailSendingConfigured,
  fromAddress,
  replyToAddress,
  resendFallbackConfigured,
} from './config';
import { postResendEmail } from './resend-client';

/** What every template in lib/email/templates returns. */
export interface EmailMessage {
  subject: string;
  html: string;
  /** Plain-text alternative — required, not optional: a missing text/plain
   *  part is one of the strongest spam signals there is. */
  text: string;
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

interface Provider {
  name: string;
  post: (email: OutboundEmail) => Promise<ProviderSendResponse>;
}

const cloudflare: Provider = { name: 'Cloudflare', post: postEmail };
const resend: Provider = { name: 'Resend', post: postResendEmail };

type Attempt =
  | { kind: 'answered'; response: ProviderSendResponse }
  | { kind: 'late' }
  | { kind: 'unreachable'; cause: unknown };

/** Statuses worth retrying: throttling and provider-side failures. */
function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 408 || status >= 500;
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
  provider: Provider,
  subject: string,
  pending: Promise<ProviderSendResponse>
): void {
  console.warn(
    `[email] "${subject}" not answered by ${provider.name} within the deadline; counting it as sent`
  );
  pending.then(
    (late) => {
      const failure = failureOf(late);
      if (failure) {
        console.error(
          `[email] "${subject}" failed after the deadline (${provider.name}): ${failure}`
        );
        reportError(
          new Error(`send failed after the deadline: ${failure}`),
          '[email]'
        );
      }
    },
    (error: unknown) => {
      console.error(
        `[email] "${subject}" failed after the deadline (${provider.name}):`,
        error
      );
      reportError(error, '[email]');
    }
  );
}

async function attempt(
  provider: Provider,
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
    throw Errors.internal(outcome.cause, 'Could not reach the email provider.');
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
 * Send one transactional email through Cloudflare Email Sending, or through
 * Resend when Cloudflare is throttled, over its daily quota or unreachable.
 *
 * Deliberately forgiving about configuration: with no
 * `CLOUDFLARE_EMAIL_API_TOKEN` the call is a logged no-op rather than a throw,
 * so local dev and the test suite exercise the surrounding flow (sign-up,
 * waitlist) without a provider account or a network round-trip. Every
 * deployed environment sets the token.
 *
 * Failures surface as `AppError`s so `handleRouteError` renders them with the
 * right status, and so the auth hook can tell Supabase which failures are
 * worth retrying.
 *
 * Cloudflare answers only after trying the recipient's mail server: 1–3 s
 * measured, 7 s at worst, against the auth hook's 5 s budget. So at the
 * deadline the email counts as handed over: the request keeps running (the
 * deadline stops waiting, it does not abort, and an aborted request is a
 * cancelled send) and its outcome is logged when it lands.
 */
export async function sendEmail({
  to,
  message,
}: SendEmailInput): Promise<SendEmailResult> {
  if (!emailSendingConfigured()) {
    console.warn(
      `[email] CLOUDFLARE_EMAIL_API_TOKEN unset — skipping "${message.subject}" to ${to}`
    );
    return { id: null, skipped: true };
  }

  const email: OutboundEmail = {
    from: fromAddress(),
    to,
    replyTo: replyToAddress(),
    subject: message.subject,
    html: message.html,
    text: message.text,
  };
  const startedAt = Date.now();
  const first = await attempt(cloudflare, email, EMAIL_SEND_TIMEOUT_MS);

  const remainingMs = EMAIL_SEND_TIMEOUT_MS - (Date.now() - startedAt);
  if (
    worthFallingBack(first) &&
    resendFallbackConfigured() &&
    remainingMs > 0
  ) {
    console.warn(
      `[email] "${message.subject}" refused by Cloudflare; sending through Resend`
    );
    return settle(await attempt(resend, email, remainingMs), message.subject);
  }
  return settle(first, message.subject);
}
