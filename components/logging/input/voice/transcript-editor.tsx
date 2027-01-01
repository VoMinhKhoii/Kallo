import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { MEAL_TEXT_MAX_LENGTH } from '@/lib/core/validation/meal';
import type { useVoiceSession } from './use-voice-session';

export function TranscriptEditor({
  voice,
  previous,
}: {
  voice: ReturnType<typeof useVoiceSession>;
  previous: string;
}) {
  const t = useTranslations('logging.voice');
  const readOnly = voice.phase === 'changed';
  const length = [previous.trim(), voice.draft.trim()]
    .filter(Boolean)
    .join(' ').length;
  const over = length > MEAL_TEXT_MAX_LENGTH;
  return (
    <div className="grid max-h-[min(44dvh,17rem)] grid-cols-1 gap-2 overflow-y-auto overscroll-contain px-4 pt-3 text-sm desk:text-base">
      <label>
        <span>{t(readOnly ? 'copy' : 'hint')}</span>
        <Textarea
          value={voice.draft}
          readOnly={readOnly}
          onChange={(event) => voice.setDraft(event.target.value)}
          aria-invalid={!readOnly && over}
          className="mt-2 max-h-32 min-h-16 rounded-xl text-kallo-text"
        />
      </label>
      {!readOnly && over && (
        <p role="alert" className="text-kallo-error">
          {t('over')}
        </p>
      )}
      {!readOnly && (
        <Button
          type="button"
          variant="ink"
          className="justify-self-end"
          disabled={over || !voice.draft.trim()}
          onClick={() => voice.insertDraft(voice.draft)}
        >
          {t('use')}
        </Button>
      )}
    </div>
  );
}
