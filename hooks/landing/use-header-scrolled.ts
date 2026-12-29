'use client';

import { useState } from 'react';
import { useScrollFrame } from './use-scroll-frame';

export function useHeaderScrolled(): boolean {
  const [scrolled, setScrolled] = useState(false);
  useScrollFrame(() => setScrolled(window.scrollY > 24));
  return scrolled;
}
