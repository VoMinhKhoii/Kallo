import type { EmailMessage } from '@/lib/infra/email/send';
import type { EmailLocale } from './layout';

export const EMAIL_TEMPLATE_KEYS = [
  'auth_otp_signin',
  'auth_otp_reauthentication',
  'auth_link_confirm',
  'auth_link_invite',
  'auth_link_recovery',
  'auth_link_email_change',
  'waitlist_confirm',
  'waitlist_welcome',
  'launch_welcome',
  'launch_prize',
  'mission_complete_log_meals',
  'mission_complete_invite_friends',
  'mission_reminder_log_meals',
  'mission_reminder_invite_friends',
] as const;

export type EmailTemplateKey = (typeof EMAIL_TEMPLATE_KEYS)[number];

export interface TemplateRef {
  key: EmailTemplateKey;
  locale: EmailLocale;
  vars: Record<string, string>;
}

export function withTemplate(
  message: EmailMessage,
  ref: TemplateRef
): EmailMessage {
  return { ...message, template: ref };
}
