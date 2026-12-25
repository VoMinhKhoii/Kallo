import { z } from 'zod';
import { accountStartedAt } from '@/lib/infra/supabase/account-start';

const sessionReply = z.looseObject({
  user: z.looseObject({
    created_at: z.string(),
    email_confirmed_at: z.string().nullish(),
  }),
});

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export function withAccountStart(text: string): string {
  const reply = sessionReply.safeParse(parseJson(text));
  if (!reply.success) return text;
  const { user } = reply.data;
  return JSON.stringify({
    ...reply.data,
    user: { ...user, created_at: accountStartedAt(user) },
  });
}
