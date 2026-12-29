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
  examples?: (locale: EmailLocale) => Record<string, string> | undefined;
  render: (locale: EmailLocale, vars: Record<string, string>) => EmailMessage;
}

const CODE: TemplateVariable = {
  name: 'code',
  required: true,
  description: 'The 6-digit code the person types in Kallo',
};

const GREETING: TemplateVariable = {
  name: 'greeting',
  required: false,
  description:
    'Localized greeting with punctuation. Uses the display name when available.',
};

const LINK: TemplateVariable = {
  name: 'url',
  required: true,
  description: 'The one-time link the button opens',
};

const DEADLINE: TemplateVariable = {
  name: 'deadline',
  required: true,
  description: 'The shared launch mission deadline, including the time zone',
};

const LUCKY_NUMBER: TemplateVariable = {
  name: 'lucky_number',
  required: true,
  description: 'The person’s lucky number for the weekly draw (1 to 999)',
};

const TIME_LEFT: TemplateVariable = {
  name: 'time_left',
  required: false,
  description: 'Time left before the deadline, such as “2 days” or “5 hours”',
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
      GREETING,
      LUCKY_NUMBER,
      {
        name: 'welcome_offer',
        required: false,
        description:
          'Thank-you line. Mentions the welcome trial only while the account’s trial is active.',
      },
      {
        name: 'offer_intro',
        required: false,
        description: 'Introduction before the highlighted benefit.',
      },
      {
        name: 'offer_benefit',
        required: false,
        description:
          'Active trial length and product, or the lucky number offer.',
      },
      {
        name: 'offer_ending',
        required: false,
        description:
          'Rest of the thank-you line after the highlighted benefit.',
      },
      {
        name: 'mission_details',
        required: false,
        description:
          'Short invitation to complete missions while any are open.',
      },
    ],
    examples: (locale) =>
      launchWelcomeEmail(locale, {
        luckyNumber: 42,
        trialDays: 7,
        missionsOpen: true,
      }).template?.vars,
    render: (locale, vars) =>
      launchWelcomeEmail(locale, {
        luckyNumber: value(vars, 'lucky_number'),
        offer: [vars.offer_intro, vars.offer_benefit, vars.offer_ending],
        missionDetails: value(vars, 'mission_details'),
        greeting: vars.greeting,
      }),
  },
  launch_prize: {
    description:
      'Prize winner. Sent within 15 minutes after an admin grants the 30-day prize.',
    variables: [GREETING, { ...LUCKY_NUMBER, required: false }],
    render: (locale, vars) =>
      launchPrizeEmail(locale, {
        greeting: vars.greeting,
        luckyNumber: value(vars, 'lucky_number'),
      }),
  },
  mission_complete_log_meals: {
    description:
      'Mission 1 complete. Logging 3 meals on each of 2 days earns 7 days of Premium.',
    variables: [
      GREETING,
      {
        name: 'circle_mission',
        required: false,
        description:
          'Circle mission nudge with its deadline. Empty once that mission is done or closed.',
      },
    ],
    render: (locale, vars) =>
      missionCompleteEmail(locale, 'log_meals', {
        greeting: vars.greeting,
        circleMission: value(vars, 'circle_mission'),
      }),
  },
  mission_complete_invite_friends: {
    description:
      'Mission 2 complete. Two friends accepting Circle invites earns 7 days of Premium.',
    variables: [GREETING],
    render: (locale, vars) =>
      missionCompleteEmail(locale, 'invite_friends', {
        greeting: vars.greeting,
      }),
  },
  mission_reminder_log_meals: {
    description:
      'Mission 1 reminder. Sent when 2 days or less are left and the mission is not done.',
    variables: [DEADLINE, TIME_LEFT, GREETING],
    render: (locale, vars) =>
      missionReminderEmail(locale, 'log_meals', {
        deadline: value(vars, 'deadline'),
        timeLeft: value(vars, 'time_left'),
        greeting: vars.greeting,
      }),
  },
  mission_reminder_invite_friends: {
    description:
      'Mission 2 reminder. Sent when 2 days or less are left and the mission is not done.',
    variables: [DEADLINE, TIME_LEFT, GREETING],
    render: (locale, vars) =>
      missionReminderEmail(locale, 'invite_friends', {
        deadline: value(vars, 'deadline'),
        timeLeft: value(vars, 'time_left'),
        greeting: vars.greeting,
      }),
  },
};
