import type { ReactNode } from 'react';

interface DashboardLayoutProps {
  composer: ReactNode;
  title: ReactNode;
  today: ReactNode;
  progress: ReactNode;
  unavailable?: ReactNode;
}

export function DashboardLayout({
  composer,
  title,
  today,
  progress,
  unavailable,
}: DashboardLayoutProps) {
  return (
    <div className="mx-auto flex w-full max-w-[1344px] flex-col gap-5 px-4 pt-1 pb-6 sm:px-5 sm:py-4 md:@container/home md:gap-4 md:py-3 lg:px-8">
      <div className="hidden md:block">{composer}</div>
      {unavailable || (
        <>
          <div className="flex min-w-0 flex-col gap-2">
            <h2 className="font-semibold text-[17px] text-kallo-text md:font-medium md:text-kallo-text-muted md:text-xs md:uppercase md:tracking-[0.08em]">
              {title}
            </h2>
            <div className="@[650px]/home:h-[clamp(216px,100dvh-558px,304px)]">
              {today}
            </div>
          </div>
          {progress}
        </>
      )}
    </div>
  );
}
