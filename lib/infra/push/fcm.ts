import 'server-only';
import { z } from 'zod';
import { safeError } from '@/lib/core/errors/safe-error';
import type { PushMessage, PushSender, PushSendResult } from './types';

export interface FcmConfig {
  projectId: string;
}

const METADATA_TOKEN_URL =
  'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token';
const REQUEST_TIMEOUT_MS = 10_000;
const TOKEN_REFRESH_MARGIN_MS = 60_000;

const metadataTokenSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number(),
});

const fcmErrorSchema = z.object({
  error: z.object({
    status: z.string().optional(),
    details: z.array(z.object({ errorCode: z.string().optional() })).optional(),
  }),
});

let cachedToken: { value: string; expiresAt: number } | null = null;
let pendingToken: Promise<string> | null = null;

export function resetFcmState(): void {
  cachedToken = null;
  pendingToken = null;
}

async function fetchAccessToken(): Promise<string> {
  const response = await fetch(METADATA_TOKEN_URL, {
    headers: { 'Metadata-Flavor': 'Google' },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`metadata token: HTTP ${response.status}`);
  const body = metadataTokenSchema.parse(await response.json());
  cachedToken = {
    value: body.access_token,
    expiresAt: Date.now() + body.expires_in * 1000,
  };
  return body.access_token;
}

async function accessToken(): Promise<string> {
  if (
    cachedToken &&
    cachedToken.expiresAt - Date.now() > TOKEN_REFRESH_MARGIN_MS
  ) {
    return cachedToken.value;
  }
  pendingToken ??= fetchAccessToken().finally(() => {
    pendingToken = null;
  });
  return pendingToken;
}

function presentationData(message: PushMessage): Record<string, string> {
  const { title, body, collapseKey, category, conversationId, sender } =
    message;
  return {
    ...(title && { n_title: title }),
    n_body: body,
    ...(collapseKey && { n_tag: collapseKey }),
    ...(category && { n_category: category }),
    ...(conversationId && { n_conversation_id: conversationId }),
    ...(sender && {
      n_sender_id: sender.id,
      n_sender_name: sender.name,
      ...(sender.avatarUrl && { n_sender_avatar_url: sender.avatarUrl }),
      ...(sender.tintKey && { n_sender_tint_key: sender.tintKey }),
    }),
  };
}

function requestBody(message: PushMessage): string {
  return JSON.stringify({
    message: {
      token: message.token,
      android: { priority: 'HIGH', ttl: '0s' },
      data: { ...message.data, ...presentationData(message) },
    },
  });
}

function parseFailure(raw: string): { errorCode: string; status: string } {
  try {
    const { error } = fcmErrorSchema.parse(JSON.parse(raw));
    return {
      errorCode:
        error.details?.find((detail) => detail.errorCode)?.errorCode ?? '',
      status: error.status ?? '',
    };
  } catch {
    return { errorCode: '', status: '' };
  }
}

function isDeadRegistration(httpStatus: number, errorCode: string): boolean {
  return (
    (httpStatus === 404 && errorCode === 'UNREGISTERED') ||
    (httpStatus === 403 && errorCode === 'SENDER_ID_MISMATCH')
  );
}

const undelivered = (message: PushMessage): PushSendResult => ({
  token: message.token,
  ok: false,
  shouldPrune: false,
});

async function sendOne(
  message: PushMessage,
  { projectId }: FcmConfig,
  bearer: string
): Promise<PushSendResult> {
  try {
    const response = await fetch(
      `https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`,
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${bearer}`,
          'content-type': 'application/json',
        },
        body: requestBody(message),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      }
    );
    const raw = await response.text().catch(() => '');
    if (response.ok) {
      return { token: message.token, ok: true, shouldPrune: false };
    }
    if (response.status === 401 && cachedToken?.value === bearer) {
      cachedToken = null;
    }
    const { errorCode, status } = parseFailure(raw);
    console.error(
      `FCM send failed (${response.status}) ${errorCode || status}`
    );
    return {
      ...undelivered(message),
      shouldPrune: isDeadRegistration(response.status, errorCode),
    };
  } catch (error) {
    console.error('FCM send failed', safeError(error));
    return undelivered(message);
  }
}

export function createFcmSender(config: FcmConfig): PushSender {
  return {
    async send(messages: PushMessage[]): Promise<PushSendResult[]> {
      if (messages.length === 0) return [];
      let bearer: string;
      try {
        bearer = await accessToken();
      } catch (error) {
        console.error('FCM access token failed', safeError(error));
        return messages.map(undelivered);
      }
      return Promise.all(
        messages.map((message) => sendOne(message, config, bearer))
      );
    },
  };
}
