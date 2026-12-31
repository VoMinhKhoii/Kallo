'use client';

import type { CSSProperties, ReactNode } from 'react';
import { useLoadGate } from './use-load-gate';

export function boneAge(ms: number) {
  return {
    style: { '--bone-age': `${ms}ms` } as CSSProperties,
    suppressHydrationWarning: true,
  };
}

export function BoneAge({ ms, children }: { ms: number; children: ReactNode }) {
  return (
    <div className="contents" {...boneAge(ms)}>
      {children}
    </div>
  );
}

export function LoadSwap({
  placeholder,
  children,
}: {
  placeholder: ReactNode;
  children: ReactNode;
}) {
  const { shown, age } = useLoadGate(children ?? undefined);
  return shown === undefined ? (
    <BoneAge ms={age}>{placeholder}</BoneAge>
  ) : (
    shown
  );
}
