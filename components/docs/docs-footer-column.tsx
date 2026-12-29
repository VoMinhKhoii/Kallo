import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/core/ui/cn';

const DOCS_LINK = 'text-base text-kallo-stone';
const PAINTED_LINK =
  'block text-balance py-1.5 font-normal text-caption text-kallo-surface/85 lg:py-1 lg:text-sm dark:text-kallo-text/85';

/**
 * One titled list of links in the footer. The label is a `p`, not a heading: a
 * page's outline starts at its `h1`. The list stays named through
 * `aria-labelledby`.
 */
export function DocsFooterColumn({
  id,
  label,
  links,
  painted,
}: {
  id: string;
  label: string;
  links: { href: string; title: string }[];
  painted: boolean;
}) {
  return (
    <div className={cn(painted && 'break-inside-avoid pb-9')}>
      <p
        className={cn(
          'font-sans-display font-semibold text-kallo-surface dark:text-kallo-text',
          painted ? 'text-balance text-sm' : 'text-base'
        )}
        id={`docs-footer-${id}`}
      >
        {label}
      </p>
      <ul
        aria-labelledby={`docs-footer-${id}`}
        className={painted ? 'mt-2.5' : 'mt-5 space-y-3.5'}
      >
        {links.map((link) => (
          <li key={link.href}>
            <Link
              className={`rounded-sm font-sans-display transition-colors hover:text-kallo-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-kallo-accent dark:hover:text-kallo-text ${painted ? PAINTED_LINK : DOCS_LINK}`}
              href={link.href}
            >
              {link.title}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
