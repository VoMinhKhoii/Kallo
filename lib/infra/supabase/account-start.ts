const STARTS_AT_CONFIRMATION_SINCE = Date.parse('2026-12-26T00:00:00+07:00');

interface AccountTimes<T> {
  created_at: T;
  email_confirmed_at?: T | null;
}

export function accountStartedAt<T extends string | Date>({
  created_at,
  email_confirmed_at,
}: AccountTimes<T>): T {
  if (!email_confirmed_at) return created_at;
  const confirmed = new Date(email_confirmed_at).getTime();
  return confirmed >= STARTS_AT_CONFIRMATION_SINCE
    ? email_confirmed_at
    : created_at;
}
