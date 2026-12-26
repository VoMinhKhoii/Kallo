import { z } from 'zod';
import { accountStartedAt } from '@/lib/infra/supabase/account-start';
import { parseJsonObject } from './auth-body';

const sessionReply = z.looseObject({
  user: z.looseObject({
    created_at: z.string(),
    email_confirmed_at: z.string().nullish(),
  }),
});

export function withAccountStart(text: string): string {
  const reply = sessionReply.safeParse(parseJsonObject(text));
  if (!reply.success) return text;
  const { user } = reply.data;
  return JSON.stringify({
    ...reply.data,
    user: { ...user, created_at: accountStartedAt(user) },
  });
}
