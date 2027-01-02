import { ANDROID_PACKAGE } from '@/lib/app-links/associations';
import { SITE_URL } from '@/lib/seo/site';

export type Device = 'iphone' | 'android' | 'computer';

export function deviceFrom(userAgent: string | null): Device {
  if (/iPhone|iPod/i.test(userAgent ?? '')) return 'iphone';
  return /Android/i.test(userAgent ?? '') ? 'android' : 'computer';
}

export const isShortInvitePath = (pathname: string) =>
  /^\/i\/[^/]+$/.test(pathname);

export const shortInviteUrl = (code: string, origin = SITE_URL) =>
  `${origin}/i/${code}`;

export function openAppUrl(
  device: Device,
  kind: 'friend' | 'group',
  ref: string,
  fallback: string
): string | null {
  if (device === 'computer') return null;
  if (device === 'iphone')
    return `nham://${kind === 'group' ? 'i' : 'invite'}/${ref}`;
  return `intent://invite/${ref}#Intent;scheme=nham;package=${ANDROID_PACKAGE};S.browser_fallback_url=${encodeURIComponent(fallback)};end`;
}
