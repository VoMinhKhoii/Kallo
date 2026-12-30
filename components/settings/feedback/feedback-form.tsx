'use client';

import { BugFilled, LightbulbFilled, SproutFilled } from '@kallo/icons';
import {
  Bug,
  ImageIcon,
  ImagePlus,
  Lightbulb,
  Loader2,
  Sprout,
  X,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { PRIMARY_BUTTON } from '@/components/settings/chrome/controls';
import { dialogShell } from '@/components/shared/dialog-shell/dialog-shell';
import { OptionStrip } from '@/components/shared/form-controls/form-controls';
import { FEEDBACK_TYPES } from '@/lib/api/contracts/feedback';
import { cn } from '@/lib/core/ui/cn';
import {
  ACCEPTED,
  MAX_LENGTH,
  type useFeedbackForm,
} from './use-feedback-form';

type FeedbackType = (typeof FEEDBACK_TYPES)[number];

const TYPE_ICONS = {
  bug: { icon: Bug, activeIcon: BugFilled },
  ingredient: { icon: Sprout, activeIcon: SproutFilled },
  idea: { icon: Lightbulb, activeIcon: LightbulbFilled },
};

type FeedbackFormProps = Pick<
  ReturnType<typeof useFeedbackForm>,
  | 'type'
  | 'setType'
  | 'message'
  | 'setMessage'
  | 'file'
  | 'problem'
  | 'pending'
  | 'fileInput'
  | 'canSubmit'
  | 'pickFile'
  | 'clearFile'
  | 'handleSubmit'
>;

/**
 * The feedback form as one compact padded block: type strip (same OptionStrip
 * control the cooking rows use), message with an inline counter, and a footer
 * that pairs the screenshot attach with the submit button.
 */
export function FeedbackForm({
  type,
  setType,
  message,
  setMessage,
  file,
  problem,
  pending,
  fileInput,
  canSubmit,
  pickFile,
  clearFile,
  handleSubmit,
}: FeedbackFormProps) {
  const t = useTranslations('settings.feedback');

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      {/* Type */}
      <div>
        <p className="text-[14px] text-kallo-text">{t('typeLabel')}</p>
        <div className="mt-2" inert={pending}>
          <OptionStrip
            options={FEEDBACK_TYPES.map((option) => ({
              value: option,
              label: t(`types.${option}`),
              ...TYPE_ICONS[option],
            }))}
            value={type}
            onChange={(next) => setType(next as FeedbackType)}
          />
        </div>
      </div>

      {/* Message */}
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <label
            htmlFor="feedback-message"
            className="text-[14px] text-kallo-text"
          >
            {t('messageLabel')}
          </label>
          <span className="text-[12px] text-kallo-text-muted tabular-nums">
            {message.length} / {MAX_LENGTH}
          </span>
        </div>
        <textarea
          id="feedback-message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={t(`placeholder.${type}`)}
          maxLength={MAX_LENGTH}
          rows={3}
          aria-required="true"
          readOnly={pending}
          className="mt-2 w-full resize-y rounded-lg border border-kallo-border bg-card px-3 py-2.5 text-[14px] text-kallo-text placeholder:text-kallo-text-muted focus-visible:border-kallo-accent focus-visible:outline-none"
        />
      </div>

      {problem && (
        <p
          role="alert"
          className={cn(dialogShell.error, 'max-sm:order-1 max-sm:text-center')}
        >
          {t(problem)}
        </p>
      )}

      {/* Footer: screenshot attach + submit */}
      <div className="flex flex-wrap items-center justify-between gap-3 max-sm:contents">
        <input
          ref={fileInput}
          type="file"
          accept={ACCEPTED}
          onChange={pickFile}
          className="hidden"
        />
        {file ? (
          <div className="flex min-w-0 items-center gap-2 rounded-lg border border-kallo-border bg-card px-3 py-1.5 text-[13px] max-sm:min-h-11 max-sm:max-w-full max-sm:self-start">
            <ImageIcon
              className="size-icon-inline shrink-0 text-kallo-text-muted"
              aria-hidden
            />
            <span className="min-w-0 flex-1 truncate text-kallo-text">
              {file.name}
            </span>
            <button
              type="button"
              onClick={clearFile}
              disabled={pending}
              aria-label={t('removeScreenshot')}
              className="shrink-0 rounded-md p-1 text-kallo-text-muted transition-colors hover:text-kallo-text"
            >
              <X className="size-icon-inline" aria-hidden />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            disabled={pending}
            className="flex h-8 items-center gap-2 rounded-lg border border-kallo-border border-dashed bg-card px-3 text-[13px] text-kallo-text-muted transition-colors hover:border-kallo-accent/50 hover:text-kallo-text max-sm:min-h-11 max-sm:max-w-full max-sm:self-start"
          >
            <ImagePlus className="size-icon-inline" aria-hidden />
            {t('addScreenshot')}
          </button>
        )}
        <button
          type="button"
          onClick={handleSubmit}
          disabled={!canSubmit}
          aria-busy={pending}
          className={cn(
            PRIMARY_BUTTON,
            'relative ml-auto cursor-pointer disabled:cursor-default max-sm:order-2 max-sm:ml-0 max-sm:h-auto max-sm:min-h-11 max-sm:w-full max-sm:py-2'
          )}
        >
          <span className={cn(pending && 'opacity-0')}>
            {problem === 'screenshotTooLarge'
              ? t('submitWithoutScreenshot')
              : t('submit')}
          </span>
          {pending && (
            <Loader2
              aria-hidden
              className="absolute size-icon-inline animate-spin"
            />
          )}
        </button>
      </div>
    </div>
  );
}
