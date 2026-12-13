import 'server-only';
import { RateLimitedError } from '@/lib/core/errors/app-error';
import { emailSendingConfigured } from '@/lib/infra/email/providers';
import {
  EmailProviderUnreachableError,
  type SendEmailInput,
  sendEmail,
} from '@/lib/infra/email/send';
import { LAUNCH_EMAIL_KINDS, type LaunchEmailKind } from './outbox';
import {
  completeMission,
  enrollNewParticipants,
  failExpiredMissions,
  findPassedMissions,
  loadLaunchSettings,
} from './store';

export const ENROLL_BATCH = 500;
export const EMAIL_BUDGET_PER_TICK = 60;
export const EMAIL_CONCURRENCY = 5;

export interface LaunchTickSummary {
  active: boolean;
  enrolled: number;
  completed: number;
  failed: number;
  emailsSent: number;
  emailsFailed: number;
  throttled: boolean;
}

type Send = (input: SendEmailInput) => Promise<unknown>;

const IDLE: LaunchTickSummary = {
  active: false,
  enrolled: 0,
  completed: 0,
  failed: 0,
  emailsSent: 0,
  emailsFailed: 0,
  throttled: false,
};

export async function runLaunchTick(
  input: { now?: Date; send?: Send } = {}
): Promise<LaunchTickSummary> {
  const now = input.now ?? new Date();
  const settings = await loadLaunchSettings();
  if (!settings?.launchStartsAt || settings.launchStartsAt > now) return IDLE;

  const enrolled = await enrollNewParticipants({
    launchStartsAt: settings.launchStartsAt,
    limit: ENROLL_BATCH,
    joinEndsAt: settings.joinEndsAt,
    waitlistBonusDays: settings.waitlistBonusDays,
  });

  let completed = 0;
  for (const mission of await findPassedMissions(now)) {
    if (await completeMission(mission, now)) completed += 1;
  }
  const failed = await failExpiredMissions(now);

  const summary: LaunchTickSummary = {
    ...IDLE,
    active: true,
    enrolled: enrolled.length,
    completed,
    failed,
  };
  if (!emailSendingConfigured()) return summary;

  const delivery = await deliver(
    LAUNCH_EMAIL_KINDS,
    now,
    input.send ?? sendEmail
  );
  return { ...summary, ...delivery };
}

export async function deliver(
  kinds: LaunchEmailKind[],
  now: Date,
  send: Send
): Promise<
  Pick<LaunchTickSummary, 'emailsSent' | 'emailsFailed' | 'throttled'>
> {
  let budget = EMAIL_BUDGET_PER_TICK;
  let emailsSent = 0;
  let emailsFailed = 0;
  for (const kind of kinds) {
    while (budget > 0) {
      const batch = await kind.claim(Math.min(EMAIL_CONCURRENCY, budget), now);
      if (batch.length === 0) break;
      budget -= batch.length;
      const results = await Promise.allSettled(
        batch.map((email) =>
          email.to
            ? send({ to: email.to, message: email.message })
            : Promise.resolve(null)
        )
      );
      let throttled = false;
      for (const [index, result] of results.entries()) {
        const email = batch[index];
        if (!email) continue;
        if (result.status === 'fulfilled') {
          if (email.to) emailsSent += 1;
          continue;
        }
        if (
          result.reason instanceof RateLimitedError ||
          result.reason instanceof EmailProviderUnreachableError
        ) {
          throttled = true;
          await kind.release(email.key);
          continue;
        }
        emailsFailed += 1;
        console.error(
          `[launch] ${kind.name} email to ${email.key} failed`,
          result.reason
        );
      }
      if (throttled) {
        console.warn(
          `[launch] email providers are throttling; ${kind.name} resumes next tick`
        );
        return { emailsSent, emailsFailed, throttled: true };
      }
    }
  }
  return { emailsSent, emailsFailed, throttled: false };
}
