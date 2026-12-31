import type { FilledIcon } from '@kallo/icons';
import type { LucideIcon } from 'lucide-react';
import { useNavIntent } from '@/hooks/navigation/route-prefetch';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/core/ui/cn';

interface MobileTabLinkProps {
  href: string;
  icon: LucideIcon | FilledIcon;
  label: string;
  active: boolean;
  badged: boolean;
}

export function MobileTabLink({
  href,
  icon: Icon,
  label,
  active,
  badged,
}: MobileTabLinkProps) {
  const intent = useNavIntent(href);
  return (
    <Link
      href={href}
      {...intent}
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'relative flex size-full items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-kallo-accent focus-visible:outline-none',
        active ? 'text-kallo-text' : 'text-kallo-text-muted'
      )}
    >
      <span className="relative">
        <Icon
          className="size-icon-touch"
          style={{ strokeWidth: 1.65 }}
          aria-hidden="true"
        />
        {badged && (
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 size-2 rounded-full bg-kallo-accent ring-2 ring-popover"
          />
        )}
      </span>
    </Link>
  );
}
