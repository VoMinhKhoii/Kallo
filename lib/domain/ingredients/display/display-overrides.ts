import displayNames from '@/data/food-cards/display-names.json';

export interface DisplayNameOverride {
  vi?: string;
  en?: string;
}

export const DISPLAY_NAME_OVERRIDES: Readonly<
  Record<string, DisplayNameOverride>
> = displayNames;
