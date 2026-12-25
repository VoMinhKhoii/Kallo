'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import * as z from 'zod/mini';
import { useAuthDialog } from '@/components/auth/auth-provider';
import { TurnstileField } from '@/components/auth/email-code/turnstile-field';
import { FormInput } from '@/components/auth/form-input';
import { dialogShell } from '@/components/shared/dialog-shell/dialog-shell';
import { useTurnstile } from '@/hooks/auth/use-turnstile';
import { cn } from '@/lib/core/ui/cn';
import {
  emailCodeErrorKey,
  emailCodeRedirect,
  sendEmailCode,
} from '@/lib/infra/auth/email-code';
import { createClient } from '@/lib/infra/supabase/client';

/**
 * Step one of email sign-in: the address, then "Send code". The same form
 * signs in an existing account and creates a new one — the code decides
 * nothing about which, so there is no sign-up form to choose.
 */
export function EmailStep() {
  const t = useTranslations('auth.emailCode');
  const locale = useLocale();
  const { next, showCode, turnstileSiteKey, requestConfigPending } =
    useAuthDialog();
  const turnstile = useTurnstile(turnstileSiteKey, locale);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const schema = z.object({ email: z.email(t('emailError')) });
  type Values = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    formState: { errors, isValid },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: '' },
    // The button stays held until the address is complete, which also blocks
    // Enter, so leaving the field is what says why.
    mode: 'onTouched',
  });

  const onSubmit = async ({ email }: Values) => {
    setLoading(true);
    setFormError(null);
    const error = await sendEmailCode(createClient(), {
      email,
      emailRedirectTo: emailCodeRedirect(window.location.origin, next, locale),
      captchaToken: turnstile.token,
    });
    // Spent either way: Turnstile tokens are single-use.
    turnstile.reset();
    setLoading(false);

    if (error) {
      setFormError(t(`errors.${emailCodeErrorKey(error)}`));
      return;
    }
    showCode(email);
  };

  // Until the check hands over a token there is nothing the send could carry.
  // A check that could not run at all (script blocked) does not hold the form:
  // the server decides, and while it only monitors it accepts the request.
  // On a static page the site key arrives after load; until it does, a null
  // key is not "Turnstile off", so the send waits for it too.
  const waitingForCheck =
    requestConfigPending ||
    (turnstile.required && !turnstile.token && !turnstile.failed);
  const checking =
    waitingForCheck && isValid && !loading && !turnstile.interactive;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <FormInput
        label={t('email')}
        type="email"
        autoComplete="email"
        placeholder={t('emailPlaceholder')}
        error={errors.email?.message}
        {...register('email')}
      />

      <div>
        <TurnstileField turnstile={turnstile} />
        {formError && (
          <p
            id="email-step-error"
            role="alert"
            className={cn(dialogShell.error, 'mb-4')}
          >
            {formError}
          </p>
        )}
        <button
          type="submit"
          disabled={loading || waitingForCheck || !isValid}
          aria-describedby={formError ? 'email-step-error' : undefined}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-kallo-ink px-4 py-3 font-medium font-sans-display text-kallo-surface text-sm tracking-tight transition-all duration-200 hover:bg-kallo-ink-hover disabled:opacity-60"
        >
          {(loading || checking) && (
            <Loader2 className="size-icon-inline animate-spin" />
          )}
          {t(checking ? 'checking' : 'sendCode')}
        </button>
      </div>
    </form>
  );
}
