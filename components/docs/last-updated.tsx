import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/i18n/config';
import { formatDatedDay, resolveRegional } from '@/lib/core/regional/regional';

/**
 * The revision stamp under a page title. Legal documents need it, and the
 * feature guides carry it once they start describing behaviour that changes.
 *
 * The date is a hand-written `YYYY-MM-DD` in frontmatter — never derived from
 * git, so reformatting a file cannot silently restamp a policy. It is rendered
 * inside a `<time>` with the machine-readable value intact and a
 * locale-formatted face.
 */
interface LastUpdatedProps {
  /** Hand-written `YYYY-MM-DD` from frontmatter. */
  date: string;
  locale: Locale;
}

export async function LastUpdated({ date, locale }: LastUpdatedProps) {
  const t = await getTranslations('docs');

  const formatted = formatDatedDay(resolveRegional(locale), date);
  if (!formatted) return null;

  return (
    <p className="mt-4 font-sans-display text-caption text-kallo-text-muted">
      <time dateTime={date}>{t('lastUpdated', { date: formatted })}</time>
    </p>
  );
}
