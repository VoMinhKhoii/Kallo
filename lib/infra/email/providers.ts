import {
  type OutboundEmail,
  type ProviderSendResponse,
  postEmail,
} from './client';
import { postResendEmail } from './resend-client';
import { postSesEmail, sesCredentials } from './ses-client';

export type EmailProviderId = 'cloudflare' | 'resend' | 'ses';

export interface EmailProvider {
  id: EmailProviderId;
  label: string;
  configured: () => boolean;
  post: (email: OutboundEmail) => Promise<ProviderSendResponse>;
}

export const EMAIL_PROVIDERS: Record<EmailProviderId, EmailProvider> = {
  cloudflare: {
    id: 'cloudflare',
    label: 'Cloudflare',
    configured: () => Boolean(process.env.CLOUDFLARE_EMAIL_API_TOKEN),
    post: postEmail,
  },
  resend: {
    id: 'resend',
    label: 'Resend',
    configured: () => Boolean(process.env.RESEND_API_KEY),
    post: postResendEmail,
  },
  ses: {
    id: 'ses',
    label: 'Amazon SES',
    configured: () => sesCredentials() !== null,
    post: postSesEmail,
  },
};

export const DEFAULT_PROVIDER_ORDER: EmailProviderId[] = [
  'cloudflare',
  'resend',
  'ses',
];

function isProviderId(value: string): value is EmailProviderId {
  return Object.hasOwn(EMAIL_PROVIDERS, value);
}

export function providerOrder(): EmailProviderId[] {
  const raw = process.env.EMAIL_PROVIDER_ORDER?.trim();
  if (!raw) return DEFAULT_PROVIDER_ORDER;
  const ids = raw
    .split(',')
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);
  const unknown = ids.filter((id) => !isProviderId(id));
  if (unknown.length > 0) {
    console.warn(
      `[email] EMAIL_PROVIDER_ORDER names unknown providers: ${unknown.join(', ')}`
    );
  }
  const known = [...new Set(ids.filter(isProviderId))];
  return known.length > 0 ? known : DEFAULT_PROVIDER_ORDER;
}

export function providerChain(): EmailProvider[] {
  return providerOrder()
    .map((id) => EMAIL_PROVIDERS[id])
    .filter((provider) => provider.configured());
}

export function emailSendingConfigured(): boolean {
  return providerChain().length > 0;
}
