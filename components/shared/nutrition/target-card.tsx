import type { ReactNode } from 'react';

interface TargetCardProps {
  summary: ReactNode;
  children: ReactNode;
}

export function TargetCard({ summary, children }: TargetCardProps) {
  return (
    <div className="grid @3xl:grid-cols-[15rem_minmax(0,1fr)] @3xl:gap-x-8 rounded-2xl border border-kallo-border bg-card p-5">
      <div>{summary}</div>
      <div className="@3xl:mt-0 mt-5 divide-y divide-kallo-border border-kallo-border border-t @3xl:border-t-0 @3xl:border-l @3xl:pt-0 pt-1 @3xl:pl-8">
        {children}
      </div>
    </div>
  );
}
