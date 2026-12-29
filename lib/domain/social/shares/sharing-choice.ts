import { createContext } from 'react';

export interface SharingChoiceGate {
  ensure: () => Promise<void>;
}

export const SharingChoiceContext = createContext<SharingChoiceGate | null>(
  null
);
