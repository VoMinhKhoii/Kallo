'use client';

import { useLocale } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { useKeyedAction } from '@/hooks/ui/use-async-action';
import { useResetOnReveal } from '@/hooks/ui/use-reset-on-reveal';
import { usePathname } from '@/i18n/navigation';
import type {
  FEEDBACK_TYPES,
  SubmitFeedbackInput,
} from '@/lib/api/contracts/feedback';
import {
  type FeedbackProblem,
  submitReport,
  uploadScreenshot,
} from './send-feedback';

type FeedbackType = (typeof FEEDBACK_TYPES)[number];

export const MAX_LENGTH = 4000;
export const MAX_BYTES = 5 * 1024 * 1024;
export const ACCEPTED = 'image/png,image/jpeg,image/webp';

/**
 * All feedback-form state and side effects, extracted from FeedbackPanel so the
 * presentation stays thin.
 */
export function useFeedbackForm() {
  const locale = useLocale();
  const pathname = usePathname();

  const [type, setType] = useState<FeedbackType>('bug');
  const [message, setMessage] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<FeedbackProblem | null>(null);
  const { isLocked: pending, run } = useKeyedAction<'send'>();
  const [sent, setSent] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const sentHeading = useRef<HTMLHeadingElement>(null);
  // Cache the uploaded screenshot per file so a failed submit retry reuses the
  // object instead of uploading a new orphan each attempt.
  const uploaded = useRef<{ file: File; path: string } | null>(null);
  const attempt = useRef<SubmitFeedbackInput | null>(null);

  // Move focus to the confirmation so screen-reader + keyboard users land on it.
  useEffect(() => {
    if (sent) sentHeading.current?.focus();
  }, [sent]);

  const canSubmit = message.trim().length > 0 && !pending;

  const pickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.files?.[0];
    e.target.value = '';
    if (pending || !next) return;
    const tooLarge = next.size > MAX_BYTES;
    setProblem(tooLarge ? 'screenshotTooLarge' : null);
    setFile(tooLarge ? null : next);
  };

  const clearFile = () => {
    if (pending) return;
    setFile(null);
    setProblem(null);
  };

  const screenshotPathFor = async (screenshot: File) => {
    if (uploaded.current?.file === screenshot) return uploaded.current.path;
    const path = await uploadScreenshot(screenshot);
    if (path) uploaded.current = { file: screenshot, path };
    return path;
  };

  const reportFor = (screenshotPath?: string): SubmitFeedbackInput => {
    const text = message.trim();
    const last = attempt.current;
    if (
      last?.type === type &&
      last.message === text &&
      last.screenshotPath === screenshotPath
    ) {
      return last;
    }
    return {
      reportId: crypto.randomUUID(),
      type,
      message: text,
      screenshotPath,
      appVersion: process.env.NEXT_PUBLIC_APP_VERSION,
      platform: 'web',
      locale,
      route: pathname,
    };
  };

  const send = async () => {
    setProblem(null);
    const screenshotPath = file ? await screenshotPathFor(file) : undefined;
    if (screenshotPath === null) {
      setProblem('uploadError');
      return;
    }
    attempt.current = reportFor(screenshotPath);
    const failure = await submitReport(attempt.current);
    if (failure) {
      setProblem(failure);
      return;
    }
    attempt.current = null;
    uploaded.current = null;
    setSent(true);
  };

  const handleSubmit = async () => {
    if (canSubmit) await run('send', send);
  };

  const reset = () => {
    setSent(false);
    // Keep the last-selected type — a follow-up is often the same kind.
    setMessage('');
    setFile(null);
    setProblem(null);
  };

  // Cache Components keeps Settings alive (hidden with React <Activity>) when
  // the user navigates away, so state survives the round trip. An unsent draft
  // should — that is the point. The "thanks" screen and a failed-submit error
  // should not: coming back later must show a fresh form, including when the
  // submission only settled after the user left.
  useResetOnReveal(() => {
    if (sent) reset();
    else setProblem((p) => (p === 'screenshotTooLarge' ? p : null));
  });

  return {
    type,
    setType: (next: FeedbackType) => {
      if (!pending) setType(next);
    },
    message,
    setMessage: (next: string) => {
      if (!pending) setMessage(next);
    },
    file,
    problem,
    pending,
    sent,
    fileInput,
    sentHeading,
    canSubmit,
    pickFile,
    clearFile,
    handleSubmit,
    reset,
  };
}
