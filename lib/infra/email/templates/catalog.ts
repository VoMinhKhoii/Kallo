import type { EmailMessage } from '@/lib/infra/email/send';
import { authLinkEmail } from './auth-link';
import { authOtpEmail } from './auth-otp';
import {
  launchPrizeEmail,
  launchWelcomeEmail,
  missionCompleteEmail,
  missionReminderEmail,
} from './launch';
import type { EmailLocale } from './layout';
import type { EmailTemplateKey } from './ref';
import { waitlistConfirmEmail, waitlistWelcomeEmail } from './waitlist';

export interface TemplateVariable {
  name: string;
  required: boolean;
  description: string;
}

export interface TemplateDefinition {
  description: string;
  variables: TemplateVariable[];
  render: (locale: EmailLocale, vars: Record<string, string>) => EmailMessage;
}

const CODE: TemplateVariable = {
  name: 'code',
  required: true,
  description: 'The 6-digit code the person types in Kallo',
};

const LINK: TemplateVariable = {
  name: 'url',
  required: true,
  description: 'The one-time link the button opens',
};

const value = (vars: Record<string, string>, name: string) => vars[name] ?? '';

export const EMAIL_TEMPLATE_CATALOG: Record<
  EmailTemplateKey,
  TemplateDefinition
> = {
  auth_otp_signin: {
    description:
      'Sign-in code. Sent every time someone asks for a code to sign in or sign up by email.',
    variables: [CODE],
    render: (locale, vars) =>
      authOtpEmail(locale, value(vars, 'code'), 'signin'),
  },
  auth_otp_reauthentication: {
    description:
      'Verification code. Sent when a signed-in person must confirm it is them before a sensitive change.',
    variables: [CODE],
    render: (locale, vars) =>
      authOtpEmail(locale, value(vars, 'code'), 'reauthentication'),
  },
  auth_link_confirm: {
    description:
      'Confirm-your-email link. Sent to sign-ups from older iOS builds that cannot type a code.',
    variables: [LINK],
    render: (locale, vars) =>
      authLinkEmail({ locale, kind: 'confirm', url: value(vars, 'url') }),
  },
  auth_link_invite: {
    description:
      'Invite link. Sent when an admin invites someone to create an account.',
    variables: [LINK],
    render: (locale, vars) =>
      authLinkEmail({ locale, kind: 'invite', url: value(vars, 'url') }),
  },
  auth_link_recovery: {
    description: 'Password reset link. Sent from "forgot password".',
    variables: [LINK],
    render: (locale, vars) =>
      authLinkEmail({ locale, kind: 'recovery', url: value(vars, 'url') }),
  },
  auth_link_email_change: {
    description:
      'Email change link. Sent to the old and the new address when someone changes their email.',
    variables: [LINK],
    render: (locale, vars) =>
      authLinkEmail({ locale, kind: 'email_change', url: value(vars, 'url') }),
  },
  waitlist_confirm: {
    description:
      'Waitlist double opt-in. Sent right after someone joins the waitlist on kallo.fit.',
    variables: [{ ...LINK, description: 'The link that confirms the address' }],
    render: (locale, vars) => waitlistConfirmEmail(locale, value(vars, 'url')),
  },
  waitlist_welcome: {
    description:
      'Waitlist welcome. Sent once, right after someone confirms their waitlist address.',
    variables: [],
    render: (locale) => waitlistWelcomeEmail(locale),
  },
  launch_welcome: {
    description:
      'Welcome + lucky number. Sent by the launch engine once an account is enrolled, within 15 minutes of sign-up.',
    variables: [
      {
        name: 'lucky_number',
        required: true,
        description: 'The person’s lucky number for the weekly draw (1 to 600)',
      },
    ],
    render: (locale, vars) =>
      launchWelcomeEmail(locale, { luckyNumber: value(vars, 'lucky_number') }),
  },
  launch_prize: {
    description:
      'Prize winner. Sent within 15 minutes after an admin grants the 30-day prize.',
    variables: [],
    render: (locale) => launchPrizeEmail(locale),
  },
  mission_complete_log_meals: {
    description:
      'Mission 1 done (3 meals on 2 days): 7 days of Premium added, Mission 2 starts.',
    variables: [],
    render: (locale) => missionCompleteEmail(locale, 'log_meals'),
  },
  mission_complete_invite_friends: {
    description:
      'Mission 2 done (2 friends accepted a circle invite): 7 more days of Premium added.',
    variables: [],
    render: (locale) => missionCompleteEmail(locale, 'invite_friends'),
  },
  mission_reminder_log_meals: {
    description:
      'Mission 1 reminder. Sent when 2 days or less are left and the mission is not done.',
    variables: [],
    render: (locale) => missionReminderEmail(locale, 'log_meals'),
  },
  mission_reminder_invite_friends: {
    description:
      'Mission 2 reminder. Sent when 2 days or less are left and the mission is not done.',
    variables: [],
    render: (locale) => missionReminderEmail(locale, 'invite_friends'),
  },
};
