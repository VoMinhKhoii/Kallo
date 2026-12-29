'use client';

import { ArrowLeft, Loader2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useAuthDialog } from '@/components/auth/auth-provider';
import { TurnstileField } from '@/components/auth/email-code/turnstile-field';
import { dialogShell } from '@/components/shared/dialog-shell/dialog-shell';
import { useEmailCodeStep } from '@/hooks/auth/use-email-code-step';
import { useTurnstile } from '@/hooks/auth/use-turnstile';
import { useRouter } from '@/i18n/navigation';
import { EMAIL_CODE_MAX_LENGTH } from '@/lib/infra/auth/email-code';
import { safeNextPath } from '@/lib/infra/auth/safe-next';

/**
 * Step two of email sign-in: type the emailed code. A code that arrives whole
 * — pasted, or filled from the browser's one-time-code suggestion — submits by
 * itself; a typed one submits with Continue, because the length is the
 * project's setting (6–10), not something the field can count to. "Send a new
 * code" is `useResendCode`.
 */
export function CodeStep() {
  const t = useTranslations('auth.emailCode');
  const locale = useLocale();
  const router = useRouter();
  const { codeEmail, next, closeDialog, showAuth, turnstileSiteKey } =
    useAuthDialog();
  const turnstile = useTurnstile(turnstileSiteKey, locale);
  const step = useEmailCodeStep({
    email: codeEmail,
    next,
    locale,
    turnstile,
    onVerified: () => {
      closeDialog();
      // `next` (an invite link) is re-validated so it can never become an open
      // redirect; a hard navigation makes the server re-read the new session.
      const safeNext = safeNextPath(next);
      if (safeNext) {
        window.location.assign(safeNext);
        return;
      }
      router.push('/logging');
      router.refresh();
    },
  });

  if (!codeEmail) return null;

  const { code, complete, verifying, resending, error, notice } = step;
  const messageId = error || notice ? 'email-code-message' : undefined;

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        step.submit();
      }}
    >
      <div className="space-y-1 text-center">
        <p className="font-sans-display text-kallo-text-muted text-sm">
          {t('sentTo')}
        </p>
        <p className="font-serif text-base text-kallo-text">{codeEmail}</p>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="email-code"
          className="block font-medium font-sans-display text-kallo-text text-xs tracking-wide"
        >
          {t('codeLabel')}
        </label>
        <input
          id="email-code"
          value={code}
          onChange={(event) => step.changeCode(event.target.value)}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={EMAIL_CODE_MAX_LENGTH}
          // eslint-disable-next-line jsx-a11y/no-autofocus -- the code field is this step's only task, reached by the user's own "Send code".
          autoFocus
          aria-invalid={error?.rejectsCode ? true : undefined}
          aria-describedby={messageId}
          className="w-full rounded-xl border border-kallo-border/60 bg-card px-4 py-3 text-center font-sans-display text-kallo-text text-xl tracking-[0.4em] outline-none transition-all duration-200 focus:border-kallo-accent"
        />
        {error && (
          <p id={messageId} role="alert" className={dialogShell.error}>
            {error.message}
          </p>
        )}
        {notice && !error && (
          <p
            id={messageId}
            className="font-sans-display text-kallo-text-muted text-sm"
          >
            {notice}
          </p>
        )}
      </div>

      <div>
        <TurnstileField turnstile={turnstile} />
        <button
          type="submit"
          disabled={verifying || resending || !complete}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-kallo-ink px-4 py-3 font-medium font-sans-display text-kallo-surface text-sm tracking-tight transition-all duration-200 hover:bg-kallo-ink-hover disabled:opacity-60"
        >
          {verifying && <Loader2 className="size-icon-inline animate-spin" />}
          {t('verify')}
        </button>
      </div>

      <div className="space-y-3 text-center">
        <button
          type="button"
          onClick={() => void step.resend()}
          disabled={!step.canResend}
          aria-busy={resending || undefined}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-kallo-border bg-card px-4 py-3 font-medium font-sans-display text-kallo-text text-sm tracking-tight transition-colors hover:bg-kallo-hover disabled:text-kallo-text-muted disabled:hover:bg-card"
        >
          {resending && <Loader2 className="size-icon-inline animate-spin" />}
          {step.cooldown > 0
            ? t('resendIn', { seconds: step.cooldown })
            : t('resend')}
        </button>
        <button
          type="button"
          onClick={showAuth}
          className="mx-auto flex items-center gap-1.5 font-sans-display text-kallo-text-muted text-sm transition-colors hover:text-kallo-text"
        >
          <ArrowLeft className="size-icon-small" />
          {t('back')}
        </button>
      </div>
    </form>
  );
}
