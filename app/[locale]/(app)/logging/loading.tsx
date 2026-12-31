import {
  LoggingDaySkeleton,
  MacroSummarySkeleton,
} from '@/components/logging/feed/feed-day-states';
import { TimelineSidebarSkeleton } from '@/components/logging/sidebar/timeline-sidebar-skeleton';

export default function LoggingLoading() {
  return (
    <div
      className="flex min-h-0 w-full min-w-0 max-w-full flex-1 flex-col gap-0 overflow-hidden lg:h-full lg:flex-row lg:gap-3"
      aria-busy="true"
    >
      <TimelineSidebarSkeleton />

      <main className="flex min-w-0 flex-1 flex-col self-stretch overflow-hidden">
        <div className="shrink-0 px-3 pt-3 pb-2 sm:px-6 sm:pt-4 sm:pb-3">
          <div className="@container mx-auto max-w-3xl">
            <MacroSummarySkeleton />
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-hidden px-3 py-3 sm:px-6 sm:py-4">
          <LoggingDaySkeleton />
        </div>
      </main>
    </div>
  );
}
