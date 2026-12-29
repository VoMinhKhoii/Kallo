import { useTranslations } from 'next-intl';
import { KalloWordmark } from '@/components/brand/kallo-wordmark';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/core/ui/cn';
import { FOOD_PAGE_CHROME } from '@/lib/seo/food-pages/page-copy';
import { FOOD_PAGE_PREFIX, isFoodLocale } from '@/lib/seo/food-pages/slugs';
import { LINKEDIN_URL } from '@/lib/seo/structured-data';
import { TOOLS_PREFIX } from '@/lib/seo/tools/slugs';

const BAR_LINK =
  'rounded-sm text-caption transition-colors hover:text-kallo-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-kallo-accent dark:hover:text-kallo-text';
const DOCS_LINK = 'text-kallo-stone';
const PAINTED_LINK = 'text-kallo-surface/85 dark:text-kallo-text/85';

interface DocsFooterBarProps {
  locale: string;
  painted: boolean;
}

export function DocsFooterBar({ locale, painted }: DocsFooterBarProps) {
  const tFooter = useTranslations('landing.footer');
  const linkInk = painted ? PAINTED_LINK : DOCS_LINK;

  return (
    <div
      className={cn(
        'flex flex-col gap-4 md:flex-row md:flex-wrap md:items-center md:gap-x-6',
        painted ? 'mt-8' : 'mt-16 border-kallo-stone/25 border-t pt-8'
      )}
    >
      <div className="flex items-center gap-x-4 sm:gap-x-6">
        <Link
          className="rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-kallo-accent"
          href="/"
        >
          <KalloWordmark className="h-4 w-auto text-kallo-surface dark:text-kallo-text" />
        </Link>
        <p className={`text-caption ${linkInk}`}>
          {tFooter('copyright', { year: '2026' })}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-x-6 gap-y-3 md:ml-auto md:flex md:items-center md:gap-x-4 lg:gap-x-6">
        <Link className={`${BAR_LINK} ${linkInk}`} href="/pricing">
          {tFooter('pricing')}
        </Link>
        <Link className={`${BAR_LINK} ${linkInk}`} href={TOOLS_PREFIX}>
          {tFooter('calculators')}
        </Link>
        {isFoodLocale(locale) ? (
          <Link className={`${BAR_LINK} ${linkInk}`} href={FOOD_PAGE_PREFIX}>
            {FOOD_PAGE_CHROME[locale].footerLink}
          </Link>
        ) : null}
        <a
          className={`${BAR_LINK} ${linkInk}`}
          href={LINKEDIN_URL}
          rel="noopener noreferrer"
          target="_blank"
        >
          {tFooter('linkedin')}
        </a>
      </div>
    </div>
  );
}
