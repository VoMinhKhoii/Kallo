import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RateLimitedError } from '@/lib/core/errors/app-error';
import {
  DEFAULT_PROVIDER_ORDER,
  emailSendingConfigured,
  providerChain,
  providerOrder,
} from '@/lib/infra/email/providers';
import { sendEmail } from '@/lib/infra/email/send';

vi.mock('@/lib/infra/telemetry/monitoring/report-error', () => ({
  reportError: vi.fn(),
}));

const MESSAGE = { subject: 'Hi', html: '<p>Hi</p>', text: 'Hi' };
const fetchMock = vi.fn<typeof fetch>();

function json(
  status: number,
  body: unknown,
  headers: Record<string, string> = {}
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

function configureAll() {
  vi.stubEnv('CLOUDFLARE_ACCOUNT_ID', 'account');
  vi.stubEnv('CLOUDFLARE_EMAIL_API_TOKEN', 'cf-token');
  vi.stubEnv('RESEND_API_KEY', 're_key');
  vi.stubEnv('SES_ACCESS_KEY_ID', 'AKIAEXAMPLE');
  vi.stubEnv('SES_SECRET_ACCESS_KEY', 'secret');
  vi.stubEnv('SES_REGION', 'ap-southeast-1');
}

describe('email provider registry', () => {
  beforeEach(() => {
    vi.stubEnv('CLOUDFLARE_ACCOUNT_ID', '');
    vi.stubEnv('CLOUDFLARE_EMAIL_API_TOKEN', '');
    vi.stubEnv('RESEND_API_KEY', '');
    vi.stubEnv('SES_ACCESS_KEY_ID', '');
    vi.stubEnv('SES_SECRET_ACCESS_KEY', '');
    vi.stubEnv('EMAIL_PROVIDER_ORDER', '');
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('defaults to SES, then Cloudflare, then Resend', () => {
    expect(providerOrder()).toEqual(DEFAULT_PROVIDER_ORDER);
    configureAll();
    expect(providerChain().map((p) => p.id)).toEqual([
      'ses',
      'cloudflare',
      'resend',
    ]);
  });

  it('follows EMAIL_PROVIDER_ORDER and skips unconfigured or unknown providers', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    configureAll();
    vi.stubEnv('RESEND_API_KEY', '');
    vi.stubEnv(
      'EMAIL_PROVIDER_ORDER',
      'ses, postmark, resend, cloudflare, ses'
    );

    expect(providerChain().map((p) => p.id)).toEqual(['ses', 'cloudflare']);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('postmark'));
    warn.mockRestore();
  });

  it('counts as unconfigured only when no provider has credentials', () => {
    expect(emailSendingConfigured()).toBe(false);
    vi.stubEnv('SES_ACCESS_KEY_ID', 'AKIAEXAMPLE');
    vi.stubEnv('SES_SECRET_ACCESS_KEY', 'secret');
    expect(emailSendingConfigured()).toBe(true);
  });

  it('falls through Cloudflare and Resend quotas to SES', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    configureAll();
    vi.stubEnv('EMAIL_PROVIDER_ORDER', 'cloudflare,resend,ses');
    fetchMock
      .mockResolvedValueOnce(
        json(429, {
          success: false,
          errors: [{ code: 10_000, message: 'quota' }],
        })
      )
      .mockResolvedValueOnce(
        json(429, { name: 'daily_quota_exceeded', message: 'quota' })
      )
      .mockResolvedValueOnce(json(200, { MessageId: 'ses-1' }));

    const result = await sendEmail({ to: 'a@b.co', message: MESSAGE });

    expect(result).toEqual({ id: 'ses-1', skipped: false });
    const [sesUrl, sesInit] = fetchMock.mock.calls[2] ?? [];
    expect(String(sesUrl)).toBe(
      'https://email.ap-southeast-1.amazonaws.com/v2/email/outbound-emails'
    );
    const headers = sesInit?.headers as Record<string, string>;
    expect(headers.Authorization).toMatch(
      /^AWS4-HMAC-SHA256 Credential=AKIAEXAMPLE\/\d{8}\/ap-southeast-1\/ses\/aws4_request, SignedHeaders=content-type;host;x-amz-date, Signature=[0-9a-f]{64}$/
    );
    expect(JSON.parse(String(sesInit?.body))).toMatchObject({
      Destination: { ToAddresses: ['a@b.co'] },
      Content: { Simple: { Subject: { Data: 'Hi' } } },
    });
    warn.mockRestore();
  });

  it('falls back to Cloudflare when SES refuses the account or its key', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    configureAll();
    fetchMock
      .mockResolvedValueOnce(
        json(
          403,
          { message: 'The security token included in the request is invalid.' },
          { 'x-amzn-ErrorType': 'UnrecognizedClientException' }
        )
      )
      .mockResolvedValueOnce(
        json(200, {
          success: true,
          errors: [],
          result: { delivered: ['a@b.co'], message_id: 'cf-1' },
        })
      );

    await expect(
      sendEmail({ to: 'a@b.co', message: MESSAGE })
    ).resolves.toMatchObject({ skipped: false });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain(
      'api.cloudflare.com'
    );
    warn.mockRestore();
  });

  it('falls back to Resend when Cloudflare refuses its token', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    configureAll();
    vi.stubEnv('EMAIL_PROVIDER_ORDER', 'cloudflare,resend');
    fetchMock
      .mockResolvedValueOnce(
        json(401, {
          success: false,
          errors: [{ code: 10_000, message: 'Authentication error' }],
        })
      )
      .mockResolvedValueOnce(json(200, { id: 're-1' }));

    await expect(
      sendEmail({ to: 'a@b.co', message: MESSAGE })
    ).resolves.toEqual({ id: 're-1', skipped: false });
    warn.mockRestore();
  });

  it('treats an SES quota error as retryable and a rejected message as final', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('SES_ACCESS_KEY_ID', 'AKIAEXAMPLE');
    vi.stubEnv('SES_SECRET_ACCESS_KEY', 'secret');
    fetchMock.mockResolvedValueOnce(
      json(
        400,
        { message: 'Daily message quota exceeded' },
        { 'x-amzn-ErrorType': 'LimitExceededException:' }
      )
    );
    await expect(
      sendEmail({ to: 'a@b.co', message: MESSAGE })
    ).rejects.toMatchObject({ status: 429 });

    fetchMock.mockResolvedValueOnce(
      json(
        400,
        { message: 'Message contains prohibited content' },
        { 'x-amzn-ErrorType': 'MessageRejected' }
      )
    );
    await expect(
      sendEmail({ to: 'a@b.co', message: MESSAGE })
    ).rejects.toMatchObject({ code: 'INTERNAL' });
    error.mockRestore();
  });

  it('falls back when SES only sends to verified addresses, and stays retryable when the others are over quota', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    configureAll();
    const sandboxRefusal = () =>
      json(
        400,
        {
          message:
            'Email address is not verified. The following identities failed the check in region AP-SOUTHEAST-1: a@b.co',
        },
        { 'x-amzn-ErrorType': 'MessageRejected' }
      );
    const cloudflareQuota = () =>
      json(429, {
        success: false,
        errors: [{ code: 10_000, message: 'quota' }],
      });
    fetchMock
      .mockResolvedValueOnce(sandboxRefusal())
      .mockResolvedValueOnce(cloudflareQuota())
      .mockResolvedValueOnce(json(200, { id: 're-1' }))
      .mockResolvedValueOnce(sandboxRefusal())
      .mockResolvedValueOnce(cloudflareQuota())
      .mockResolvedValueOnce(
        json(429, { name: 'daily_quota_exceeded', message: 'quota' })
      );

    await expect(
      sendEmail({ to: 'a@b.co', message: MESSAGE })
    ).resolves.toEqual({ id: 're-1', skipped: false });
    await expect(
      sendEmail({ to: 'a@b.co', message: MESSAGE })
    ).rejects.toBeInstanceOf(RateLimitedError);
    warn.mockRestore();
    error.mockRestore();
  });
});
