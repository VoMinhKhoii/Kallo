'use client';

import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { useResendCode } from '@/hooks/auth/use-resend-code';
import type { TurnstileState } from '@/hooks/auth/use-turnstile';
import {
  EMAIL_CODE_MAX_LENGTH,
  EMAIL_CODE_MIN_LENGTH,
  emailCodeErrorKey,
} from '@/lib/infra/auth/email-code';
import { createClient } from '@/lib/infra/supabase/client';

export interface EmailCodeStepError {
  message: string;
  rejectsCode: boolean;
}

export function useEmailCodeStep(input: {
  email: string | null;
  next: string | null;
  locale: string;
  turnstile: TurnstileState;
  onVerified: () => void;
}) {
  const { email, onVerified } = input;
  const t = useTranslations('auth.emailCode');
  const resendCode = useResendCode(input);
  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<EmailCodeStepError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const verifyingRef = useRef(false);
  const resendingRef = useRef(false);
  const queuedCode = useRef<string | null>(null);

  const fail = (message: string, rejectsCode: boolean) => {
    setError({ message, rejectsCode });
    toast.error(message);
  };

  const verify = async (value: string) => {
    if (!email || verifyingRef.current) return;
    verifyingRef.current = true;
    setVerifying(true);
    setError(null);
    setNotice(null);
    const { error: verifyError } = await createClient().auth.verifyOtp({
      email,
      token: value,
      type: 'email',
    });
    if (!verifyError) {
      onVerified();
      return;
    }
    verifyingRef.current = false;
    setVerifying(false);
    const key = emailCodeErrorKey(verifyError);
    fail(t(`errors.${key}`), key === 'invalidCode');
  };

  const requestVerify = (value: string) => {
    if (resendingRef.current) {
      queuedCode.current = value;
      return;
    }
    void verify(value);
  };

  const changeCode = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, EMAIL_CODE_MAX_LENGTH);
    const arrivedWhole = digits.length - code.length > 1;
    setCode(digits);
    setError(null);
    queuedCode.current = null;
    if (arrivedWhole && digits.length >= EMAIL_CODE_MIN_LENGTH) {
      requestVerify(digits);
    }
  };

  const complete = code.length >= EMAIL_CODE_MIN_LENGTH;

  const submit = () => {
    if (complete) requestVerify(code);
  };

  const resend = async () => {
    if (verifyingRef.current || resendingRef.current) return;
    resendingRef.current = true;
    const typed = code;
    setError(null);
    setNotice(null);
    const sendError = await resendCode.resend();
    resendingRef.current = false;
    const queued = queuedCode.current;
    queuedCode.current = null;
    if (sendError) {
      const key = emailCodeErrorKey(sendError);
      fail(
        t(key === 'generic' ? 'errors.resendFailed' : `errors.${key}`),
        false
      );
    } else {
      setNotice(t('resent'));
      setCode((current) => (current === typed ? '' : current));
    }
    if (queued) void verify(queued);
  };

  return {
    code,
    complete,
    verifying,
    resending: resendCode.resending,
    cooldown: resendCode.cooldown,
    canResend: resendCode.ready && !verifying,
    error,
    notice,
    changeCode,
    submit,
    resend,
  };
}
