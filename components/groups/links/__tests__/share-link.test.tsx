// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ShareLink } from '../share-link';

const toastError = vi.hoisted(() => vi.fn());
vi.mock('sonner', () => ({ toast: { error: toastError } }));
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: { date: string }) =>
    key === 'expires' ? `expires ${values?.date}` : key,
  useLocale: () => 'en',
}));

const url = `${window.location.origin}/i/7kq2mxp9wb`;
const renderLink = () =>
  render(
    <ShareLink
      link={{ code: '7kq2mxp9wb', expiresAt: '2030-05-23T12:00:00.000Z' }}
      label="Your friend link"
      text="Add me on Kallo"
    />
  );
const stub = (name: 'clipboard' | 'share', value: unknown) =>
  Object.defineProperty(navigator, name, { configurable: true, value });
const press = (name: string) =>
  act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
  });

afterEach(() => {
  stub('share', undefined);
  vi.restoreAllMocks();
  toastError.mockReset();
});

it('shows the short link without its scheme, when it expires, and nothing to edit', () => {
  renderLink();
  const field = screen.getByRole('textbox', { name: 'Your friend link' });
  expect(field).toHaveValue(url.replace('http://', ''));
  expect(field).toHaveAccessibleDescription(/^expires .*23/);
  expect(screen.getAllByRole('button')).toHaveLength(1);
});

it('copies the full link', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  stub('clipboard', { writeText });
  renderLink();
  await press('copy');
  expect(writeText).toHaveBeenCalledWith(url);
  expect(screen.getByRole('button', { name: 'copied' })).toBeVisible();
});

it('shares one line and the link where the device can share', async () => {
  const share = vi.fn().mockResolvedValue(undefined);
  stub('share', share);
  renderLink();
  await press('shareLink');
  expect(share).toHaveBeenCalledWith({ text: 'Add me on Kallo', url });

  share.mockRejectedValue(new DOMException('', 'AbortError'));
  await press('shareLink');
  expect(toastError).not.toHaveBeenCalled();
  share.mockRejectedValue(new Error('blocked'));
  await press('shareLink');
  expect(toastError).toHaveBeenCalledWith('shareError');
});

describe('the clipboard refuses', () => {
  const pointer = (coarse: boolean) =>
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: (query: string) => ({ matches: coarse, media: query }),
    });

  it.each([
    [false, 'Mozilla/5.0 (Windows NT 10.0)', 'copySelectedCtrl'],
    [false, 'Mozilla/5.0 (Macintosh)', 'copySelectedMac'],
    [true, 'Mozilla/5.0 (iPhone)', 'copySelectedTouch'],
  ])(
    'selects the link and says how to copy it',
    async (coarse, agent, hint) => {
      const writeText = vi.fn().mockRejectedValueOnce(new Error('denied'));
      stub('clipboard', { writeText });
      pointer(coarse);
      vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(agent);
      renderLink();
      await press('copy');
      const field = screen.getByRole<HTMLInputElement>('textbox');
      expect(field).toHaveFocus();
      expect(field.selectionEnd).toBe(field.value.length);
      expect(field).toHaveAccessibleDescription(hint);

      writeText.mockResolvedValue(undefined);
      await press('copy');
      expect(field).toHaveAccessibleDescription(/^expires/);
    }
  );
});
