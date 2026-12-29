import { useTranslations } from 'next-intl';
import { Textarea } from '@/components/ui/textarea';
import type { useVoiceSession } from './use-voice-session';

type Transcript = Pick<
  ReturnType<typeof useVoiceSession>,
  'draft' | 'setDraft' | 'phase' | 'share' | 'shared'
>;

export function TranscriptEditor({
  voice,
  over,
}: {
  voice: Transcript;
  over: boolean;
}) {
  const t = useTranslations('logging.voice');
  const readOnly = voice.phase === 'changed';
  return (
    <>
      <label className="block space-y-2">
        <span>{t(readOnly ? 'copy' : 'hint')}</span>
        <Textarea
          value={voice.draft}
          readOnly={readOnly}
          onChange={(event) => voice.setDraft(event.target.value)}
          aria-invalid={!readOnly && over}
          className="max-h-52 min-h-24 rounded-xl text-kallo-text"
        />
      </label>
      {!readOnly && over && (
        <p role="alert" className="text-kallo-error">
          {t('over')}
        </p>
      )}
      {voice.share && (
        <p role="status">{t(voice.shared ? 'shared' : 'notShared')}</p>
      )}
    </>
  );
}
