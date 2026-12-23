import { getLocale, getTranslations } from 'next-intl/server';
import { DocsFooterBar } from '@/components/docs/docs-footer-bar';
import { DocsFooterColumn } from '@/components/docs/docs-footer-column';
import { NightField } from '@/components/landing-page/night-field';
import type { DocsNavSection } from '@/lib/domain/docs/tree';
import { ALTERNATIVES_CHROME } from '@/lib/seo/alternatives/chrome';
import { ALTERNATIVE_PAGES } from '@/lib/seo/alternatives/pages';
import {
  ALTERNATIVE_SLUGS,
  ALTERNATIVES_LOCALE,
  alternativePath,
} from '@/lib/seo/alternatives/slugs';
import { COMPARE_PAGES } from '@/lib/seo/compare/pages';
import { COMPARE_SLUGS, comparePath } from '@/lib/seo/compare/slugs';
import { FOODS } from '@/lib/seo/food-pages/food-registry';
import { FOOTER_MEALS } from '@/lib/seo/food-pages/footer-meals';
import { FOOD_PAGE_CHROME } from '@/lib/seo/food-pages/page-copy';
import { FOOD_PAGE_PREFIX, isFoodLocale } from '@/lib/seo/food-pages/slugs';
import { TOOL_COPY } from '@/lib/seo/tools/content';
import { TOOL_SLUGS, TOOLS_PREFIX } from '@/lib/seo/tools/slugs';

/**
 * The docs navigation, as a footer.
 *
 * This replaced a sticky left sidebar. On a documentation site the full tree is
 * reference material you consult between reads, not a rail you need in view at
 * all times — and moving it out of the viewport gives the reading column the
 * page back. The header keeps ⌘K search for jumping without scrolling.
 *
 * Inverted on the docs: espresso ink ground, cream headings, stone links. The colour flip
 * is what ends the document — it needs no top border and no extra spacing to
 * read as "past the content", which a same-surface footer would.
 *
 * `kallo-stone` is the muted ink for this ground specifically. `kallo-text-muted`
 * is tuned to sit on cream and would nearly vanish here.
 *
 * One column below `sm` on the docs, left-aligned: a phone reading two narrow columns of
 * page titles wraps most of them, and the wrapping is what makes a directory
 * hard to scan.
 */
interface DocsFooterProps {
  sections: DocsNavSection[];
  /**
   * Wear the landing page's frame instead of the docs one.
   *
   * The ground is the page's own painting at night (`NightField`), so the ink
   * slab and its gap are only the docs'. Links pack into newspaper columns.
   *
   * And the landing measure: the default `90rem / px-4 / sm:px-6` is matched to
   * `app/[locale]/docs/layout.tsx`, so the footer's columns line up with the
   * article above them. The landing page frames everything at `86rem` with far
   * wider side padding, and against that the default makes the footer look like
   * it belongs to a different page.
   */
  landing?: boolean;
}

export async function DocsFooter({
  sections,
  landing = false,
}: DocsFooterProps) {
  const t = await getTranslations('docs');
  const tSections = await getTranslations('docs.sections');
  const tFooter = await getTranslations('landing.footer');
  const locale = await getLocale();

  return (
    <footer
      className={
        landing
          ? 'relative isolate overflow-hidden [--field-solid:13rem] lg:[--field-solid:max(16rem,10vw)]'
          : 'mt-24 bg-kallo-ink dark:border-kallo-border dark:border-t dark:bg-card'
      }
    >
      {landing ? <NightField /> : null}
      <div
        className={
          landing
            ? 'mx-auto max-w-[86rem] px-6 pt-(--field-solid) pb-8 sm:px-12 lg:px-20'
            : 'mx-auto max-w-[90rem] px-4 py-16 sm:px-6'
        }
      >
        <nav
          aria-label={t('menu.label')}
          className={
            landing
              ? 'columns-2 gap-x-6 text-left md:columns-3 lg:columns-6'
              : 'grid grid-cols-1 gap-x-8 gap-y-12 text-left sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
          }
        >
          {sections.map((section) => (
            <DocsFooterColumn
              painted={landing}
              id={section.id}
              key={section.id}
              label={tSections(section.id)}
              links={section.links.map((link) => ({
                href: `/docs/${link.slug}`,
                title: link.title,
              }))}
            />
          ))}
          {isFoodLocale(locale) ? (
            <>
              <DocsFooterColumn
                painted={landing}
                id="meals"
                label={FOOD_PAGE_CHROME[locale].footerLink}
                links={FOOTER_MEALS[locale].map((slug) => ({
                  href: `${FOOD_PAGE_PREFIX}/${slug}`,
                  title: FOODS[slug].copy.name,
                }))}
              />
              <DocsFooterColumn
                painted={landing}
                id="tools"
                label={tFooter('calculators')}
                links={TOOL_SLUGS.map((slug) => ({
                  href: `${TOOLS_PREFIX}/${slug}`,
                  title: TOOL_COPY[locale][slug].name,
                }))}
              />
            </>
          ) : null}
          {/* The alternatives and comparison pages' way into the site; English only. */}
          {locale === ALTERNATIVES_LOCALE ? (
            <DocsFooterColumn
              painted={landing}
              id="alternatives"
              label={ALTERNATIVES_CHROME.footerLabel}
              links={[
                ...ALTERNATIVE_SLUGS.map((slug) => ({
                  href: alternativePath(slug),
                  title: landing
                    ? ALTERNATIVE_PAGES[slug].footerTitle
                    : ALTERNATIVE_PAGES[slug].title,
                })),
                ...COMPARE_SLUGS.map((slug) => ({
                  href: comparePath(slug),
                  title: COMPARE_PAGES[slug].title,
                })),
              ]}
            />
          ) : null}
        </nav>

        <DocsFooterBar locale={locale} painted={landing} />
      </div>
    </footer>
  );
}
