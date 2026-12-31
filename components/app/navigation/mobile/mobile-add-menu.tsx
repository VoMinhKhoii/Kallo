'use client';

import { Gauge, PencilLine, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { QuickWeightSheet } from '@/components/dashboard/progress/quick-weight-sheet';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useRouter } from '@/i18n/navigation';

const rowClass =
  'min-h-[51px] gap-3 rounded-2xl px-4 text-[15px] font-medium text-kallo-text';

export function MobileAddMenu() {
  const t = useTranslations('app.addSheet');
  const tTab = useTranslations('app.tabBar');
  const router = useRouter();
  const [weightOpen, setWeightOpen] = useState(false);
  const plusRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            ref={plusRef}
            type="button"
            aria-label={tTab('add')}
            className="group flex size-full items-center justify-center rounded-full bg-[linear-gradient(135deg,var(--kallo-brand-apricot),var(--kallo-brand-lilac))] text-kallo-ink-fixed shadow-sm focus-visible:ring-2 focus-visible:ring-kallo-accent focus-visible:outline-none active:scale-95 dark:shadow-none"
          >
            <Plus
              className="size-[30px] motion-safe:transition-transform motion-safe:duration-200 group-data-[state=open]:rotate-45"
              style={{ strokeWidth: 2.3 }}
              aria-hidden="true"
            />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          aria-label={t('title')}
          align="center"
          side="top"
          sideOffset={12}
          collisionPadding={8}
          className="w-[198px] rounded-[23px] border-0 p-1.5 shadow-lg ring-1 ring-inset ring-kallo-ink-fixed/5 motion-reduce:animate-none! dark:ring-white/5"
          onCloseAutoFocus={(event) => {
            if (weightOpen) event.preventDefault();
          }}
        >
          <DropdownMenuItem
            className={rowClass}
            onSelect={() => router.push('/logging')}
          >
            <PencilLine
              className="size-icon-primary text-kallo-text"
              aria-hidden="true"
            />
            {t('logMeal')}
          </DropdownMenuItem>
          <DropdownMenuSeparator className="my-0 mr-3 ml-[50px] bg-kallo-track" />
          <DropdownMenuItem
            className={rowClass}
            onSelect={() => setWeightOpen(true)}
          >
            <Gauge
              className="size-icon-primary text-kallo-text"
              aria-hidden="true"
            />
            {t('logWeight')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <QuickWeightSheet
        open={weightOpen}
        onOpenChange={setWeightOpen}
        returnFocusRef={plusRef}
      />
    </>
  );
}
