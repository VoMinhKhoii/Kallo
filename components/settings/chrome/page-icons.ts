import {
  CircleUserRoundFilled,
  CookingPotFilled,
  CreditCardFilled,
  type FilledIcon,
  GaugeFilled,
  KeyRoundFilled,
  MessageSquareFilled,
  ShieldFilled,
  SlidersHorizontalFilled,
} from '@kallo/icons';
import {
  CircleUserRound,
  CookingPot,
  CreditCard,
  Gauge,
  KeyRound,
  type LucideIcon,
  MessageSquare,
  Shield,
  SlidersHorizontal,
} from 'lucide-react';
import type { SettingsPageId } from '@/lib/domain/settings/pages';

export const SETTINGS_PAGE_ICONS: Record<
  SettingsPageId,
  { icon: LucideIcon; activeIcon: FilledIcon }
> = {
  profile: { icon: CircleUserRound, activeIcon: CircleUserRoundFilled },
  body: { icon: Gauge, activeIcon: GaugeFilled },
  preferences: { icon: SlidersHorizontal, activeIcon: SlidersHorizontalFilled },
  cooking: { icon: CookingPot, activeIcon: CookingPotFilled },
  privacy: { icon: Shield, activeIcon: ShieldFilled },
  subscriptions: { icon: CreditCard, activeIcon: CreditCardFilled },
  account: { icon: KeyRound, activeIcon: KeyRoundFilled },
  feedback: { icon: MessageSquare, activeIcon: MessageSquareFilled },
};
