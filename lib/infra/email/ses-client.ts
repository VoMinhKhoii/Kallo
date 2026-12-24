import { createHash, createHmac } from 'node:crypto';
import { z } from 'zod';
import type { OutboundEmail, ProviderSendResponse } from './client';

const SERVICE = 'ses';
const PATH = '/v2/email/outbound-emails';
const RETRYABLE_ERRORS = new Set([
  'TooManyRequestsException',
  'LimitExceededException',
  'ThrottlingException',
  'SendingPausedException',
  'AccountSuspendedException',
]);

function isRetryableRefusal(errorType: string, detail: string): boolean {
  return (
    RETRYABLE_ERRORS.has(errorType) ||
    (errorType === 'MessageRejected' &&
      /email address is not verified/i.test(detail))
  );
}

const responseSchema = z.object({
  MessageId: z.string().nullish().catch(null),
  message: z.string().nullish().catch(null),
  Message: z.string().nullish().catch(null),
});

export interface SesCredentials {
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
}

export function sesCredentials(): SesCredentials | null {
  const accessKeyId = process.env.SES_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.SES_SECRET_ACCESS_KEY?.trim();
  if (!accessKeyId || !secretAccessKey) return null;
  return {
    accessKeyId,
    secretAccessKey,
    region: process.env.SES_REGION?.trim() || 'ap-southeast-1',
  };
}

const sha256 = (data: string) =>
  createHash('sha256').update(data, 'utf8').digest('hex');
const hmac = (key: string | Buffer, data: string) =>
  createHmac('sha256', key).update(data, 'utf8').digest();

export function signSesRequest(input: {
  credentials: SesCredentials;
  host: string;
  path: string;
  body: string;
  now: Date;
}): Record<string, string> {
  const { credentials, host, path, body, now } = input;
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const signedHeaders = 'content-type;host;x-amz-date';
  const canonicalRequest = [
    'POST',
    path,
    '',
    `content-type:application/json\nhost:${host}\nx-amz-date:${amzDate}\n`,
    signedHeaders,
    sha256(body),
  ].join('\n');
  const scope = `${dateStamp}/${credentials.region}/${SERVICE}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    scope,
    sha256(canonicalRequest),
  ].join('\n');
  const signingKey = hmac(
    hmac(
      hmac(
        hmac(`AWS4${credentials.secretAccessKey}`, dateStamp),
        credentials.region
      ),
      SERVICE
    ),
    'aws4_request'
  );
  const signature = createHmac('sha256', signingKey)
    .update(stringToSign, 'utf8')
    .digest('hex');
  return {
    'Content-Type': 'application/json',
    'X-Amz-Date': amzDate,
    Authorization: `AWS4-HMAC-SHA256 Credential=${credentials.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
}

export async function postSesEmail(
  email: OutboundEmail
): Promise<ProviderSendResponse> {
  const credentials = sesCredentials();
  if (!credentials) {
    throw new Error(
      'SES_ACCESS_KEY_ID and SES_SECRET_ACCESS_KEY must be set to send through Amazon SES.'
    );
  }
  const host = `email.${credentials.region}.amazonaws.com`;
  const body = JSON.stringify({
    FromEmailAddress: email.from,
    Destination: { ToAddresses: [email.to] },
    ReplyToAddresses: [email.replyTo],
    Content: {
      Simple: {
        Subject: { Data: email.subject, Charset: 'UTF-8' },
        Body: {
          Html: { Data: email.html, Charset: 'UTF-8' },
          Text: { Data: email.text, Charset: 'UTF-8' },
        },
      },
    },
  });
  const response = await fetch(`https://${host}${PATH}`, {
    method: 'POST',
    headers: signSesRequest({
      credentials,
      host,
      path: PATH,
      body,
      now: new Date(),
    }),
    body,
  });
  const parsed = responseSchema.safeParse(
    await response.json().catch(() => null)
  );
  const payload = parsed.success ? parsed.data : null;
  if (response.ok) {
    return {
      status: response.status,
      success: true,
      errors: [],
      messageId: payload?.MessageId ?? null,
      undeliverable: [],
    };
  }
  const errorType =
    response.headers.get('x-amzn-errortype')?.split(':')[0] ?? 'UnknownError';
  const detail = payload?.message ?? payload?.Message ?? 'no error body';
  const status = isRetryableRefusal(errorType, detail) ? 429 : response.status;
  return {
    status,
    success: false,
    errors: [
      {
        code: response.status,
        message: `${errorType}: ${detail}`,
      },
    ],
    messageId: null,
    undeliverable: [],
  };
}
