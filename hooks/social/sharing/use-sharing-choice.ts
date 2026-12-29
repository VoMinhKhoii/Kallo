'use client';

import { useContext } from 'react';
import {
  SharingChoiceContext,
  type SharingChoiceGate,
} from '@/lib/domain/social/shares/sharing-choice';

const noChoiceNeeded: SharingChoiceGate = {
  ensure: () => Promise.resolve(),
};

export function useSharingChoice(): SharingChoiceGate {
  return useContext(SharingChoiceContext) ?? noChoiceNeeded;
}
