import { getTranslations } from 'next-intl/server';
import { Bone } from '@/components/shared/placeholder/bones';

const NAV_WIDTHS = ['w-20', 'w-[72px]', 'w-16', 'w-12', 'w-14'];

/**
 * The authenticated shell's static stand-in.
 *
 * Under Cache Components the `(app)` layout reads the Supabase session behind
 * a `<Suspense>` boundary, and this is its fallback, so it is what a direct
 * visit to any app route paints first. It mirrors the real `AppShell` frame
 * and leaves the column empty, since it cannot know which page is coming.
 */
export async function AppShellSkeleton() {
  const t = await getTranslations('common');

  return (
    <div
      className="fixed inset-0 flex min-w-0 flex-col overflow-clip bg-kallo-surface md:flex-row"
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label={t('loading')}
    >
      <div className="flex min-h-0 min-w-0 flex-1 gap-3 overflow-x-clip pt-[env(safe-area-inset-top)] md:p-3">
        <div className="hidden md:block">
          <div className="flex h-full w-[260px] shrink-0 flex-col rounded-xl border border-kallo-border/60 bg-sidebar shadow-kallo-text/[0.03] shadow-sm">
            <div className="flex h-[66px] shrink-0 items-center px-[23px]">
              <Bone className="h-5 w-16" />
            </div>
            <div className="flex-1 px-3">
              <div className="flex h-5 items-center px-[11px]">
                <Bone className="h-2 w-8" />
              </div>
              {NAV_WIDTHS.map((width) => (
                <div
                  className="flex h-[42px] items-center gap-3 px-[11px]"
                  key={width}
                >
                  <Bone className="size-5 rounded-md" />
                  <Bone className={`h-3 ${width}`} />
                </div>
              ))}
            </div>
            <div className="flex h-[67px] shrink-0 items-center gap-2 border-kallo-border/40 border-t px-4">
              <Bone className="size-7" />
              <Bone className="h-3 w-24" />
            </div>
          </div>
        </div>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex h-12 shrink-0 items-center justify-end px-3 md:hidden">
            <Bone className="size-9" />
          </div>
        </div>
      </div>
      {/* The mobile tab bar's pill, at its real footprint. */}
      <div className="shrink-0 px-2 pt-1.5 pb-[max(env(safe-area-inset-bottom),0.5rem)] md:hidden">
        <div className="h-16 rounded-full bg-card shadow-nav" />
      </div>
    </div>
  );
}
