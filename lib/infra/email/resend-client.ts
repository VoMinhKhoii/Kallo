import { z } from 'zod';
import type { OutboundEmail, ProviderSendResponse } from './client';

const RESEND_URL = 'https://api.resend.com/emails';

const responseSchema = z.object({
  id: z.string().nullish().catch(null),
  name: z.string().nullish().catch(null),
  message: z.string().nullish().catch(null),
});

export async function postResendEmail(
  email: OutboundEmail
): Promise<ProviderSendResponse> {
  const token = process.env.RESEND_API_KEY;
  if (!token) {
    throw new Error('RESEND_API_KEY must be set to send through Resend.');
  }

  const response = await fetch(RESEND_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: email.from,
      to: [email.to],
      reply_to: email.replyTo,
      subject: email.subject,
      html: email.html,
      text: email.text,
    }),
  });

  const parsed = responseSchema.safeParse(
    await response.json().catch(() => null)
  );
  const body = parsed.success ? parsed.data : null;
  const errors = response.ok
    ? []
    : [
        {
          code: response.status,
          message:
            [body?.name, body?.message].filter(Boolean).join(': ') ||
            'no error body',
        },
      ];
  return {
    status: response.status,
    success: response.ok,
    errors,
    messageId: body?.id ?? null,
    undeliverable: [],
  };
}
