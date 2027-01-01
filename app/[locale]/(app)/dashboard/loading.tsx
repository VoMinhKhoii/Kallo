import { DashboardLayout } from '@/components/dashboard/dashboard-layout';
import { ProgressPlaceholder } from '@/components/dashboard/progress/progress-frame';
import { TodayDockSkeleton } from '@/components/dashboard/today/today-dock-skeleton';

export default function DashboardLoading() {
  return (
    <main
      className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden bg-kallo-surface/30 font-sans-display dark:bg-transparent"
      aria-busy="true"
    >
      <DashboardLayout
        composer={
          <div className="h-12 rounded-2xl border border-kallo-border/60 bg-card" />
        }
        title={
          <span className="block h-[1.5em] w-16 rounded-full bg-kallo-track md:h-4" />
        }
        today={
          <>
            <div className="md:hidden">
              <TodayDockSkeleton />
            </div>
            <div className="hidden h-full min-h-[180px] rounded-2xl border border-kallo-border/60 bg-card motion-safe:animate-pulse md:block" />
          </>
        }
        progress={<ProgressPlaceholder />}
      />
    </main>
  );
}
