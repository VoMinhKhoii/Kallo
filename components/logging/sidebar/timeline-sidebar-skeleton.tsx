'use client';

import { useTranslations } from 'next-intl';
import { Bone } from '@/components/shared/placeholder/bones';

export function TimelineSidebarSkeleton() {
  const t = useTranslations('logging.timelineSidebar');

  return (
    <nav
      aria-label={t('navigationLabel')}
      className="hidden h-full w-72 shrink-0 flex-col overflow-hidden border-border/40 border-r py-3 pr-3 lg:flex"
    >
      <div className="mb-3 ml-3 flex h-[34px] shrink-0 items-center justify-center rounded-xl border border-kallo-border/60">
        <Bone className="h-2.5 w-24" />
      </div>
      <div aria-busy="true" className="ml-3 flex flex-col gap-2">
        <div className="flex h-[18px] items-center">
          <Bone className="h-2 w-20" />
        </div>
        {[0, 1, 2].map((week) => (
          <div className="flex h-8 items-center gap-2 px-1" key={week}>
            <Bone className="h-3 w-14" />
            <Bone className="h-2.5 w-24" />
          </div>
        ))}
      </div>
    </nav>
  );
}
