// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WizardShell } from '../wizard-shell';

const {
  clearStepOneLocaleDraftMock,
  currentLocaleRef,
  pushMock,
  readStepOneLocaleDraftMock,
  saveOnboardingScreenMock,
  screenOriginPropsSpy,
  toastErrorMock,
} = vi.hoisted(() => ({
  clearStepOneLocaleDraftMock: vi.fn(),
  currentLocaleRef: { value: 'en' as 'en' | 'vi' },
  pushMock: vi.fn(),
  readStepOneLocaleDraftMock: vi.fn(),
  saveOnboardingScreenMock: vi.fn().mockResolvedValue(undefined),
  screenOriginPropsSpy: vi.fn(),
  toastErrorMock: vi.fn(),
}));

vi.mock('sonner', () => ({ toast: { error: toastErrorMock } }));

vi.mock('next-intl', () => ({
  useTranslations: () => {
    const t = (key: string, params?: Record<string, unknown>) => {
      if (params) {
        return Object.entries(params).reduce(
          (str, [k, v]) => str.replace(`{${k}}`, String(v)),
          key
        );
      }
      return key;
    };
    t.rich = t;
    t.raw = t;
    return t;
  },
  useLocale: () => currentLocaleRef.value,
}));

vi.mock('@/lib/domain/onboarding/actions', () => ({
  saveOnboardingScreen: saveOnboardingScreenMock,
}));

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({
    push: pushMock,
    replace: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

vi.mock('@/lib/domain/onboarding/steps/step-one-locale-draft', () => ({
  clearStepOneLocaleDraft: clearStepOneLocaleDraftMock,
  readStepOneLocaleDraft: readStepOneLocaleDraftMock,
}));

vi.mock('../screen-body-metrics', () => ({
  ScreenBodyMetrics: () => <div>Body Metrics &amp; Targets</div>,
}));

vi.mock('../screen-origin', () => ({
  ScreenOrigin: ({
    defaultValues,
    onChange,
  }: {
    defaultValues: {
      countryOfOrigin: string | null;
      countryOfResidence: string | null;
      preferredLocale: 'en' | 'vi';
    };
    onChange: (data: {
      countryOfOrigin: string | null;
      countryOfResidence: string | null;
      preferredLocale: 'en' | 'vi';
    }) => void;
  }) => {
    screenOriginPropsSpy(defaultValues);
    const lastReportedSignature = React.useRef<string | null>(null);

    React.useEffect(() => {
      const signature = JSON.stringify(defaultValues);
      if (lastReportedSignature.current === signature) {
        return;
      }

      lastReportedSignature.current = signature;
      onChange(defaultValues);
    }, [defaultValues, onChange]);

    return <div>Origin</div>;
  },
}));

vi.mock('../screen-cooking', () => ({
  ScreenCooking: () => <div>Cooking Habits</div>,
}));

vi.mock('../step-indicator', () => ({
  StepIndicator: () => <div>Step Indicator</div>,
}));

describe('WizardShell', () => {
  beforeEach(() => {
    clearStepOneLocaleDraftMock.mockReset();
    currentLocaleRef.value = 'en';
    pushMock.mockReset();
    readStepOneLocaleDraftMock.mockReset();
    readStepOneLocaleDraftMock.mockReturnValue(null);
    saveOnboardingScreenMock.mockClear();
    screenOriginPropsSpy.mockClear();
    toastErrorMock.mockClear();
  });

  it('drops the composer toast clearance while the wizard covers Logging', () => {
    const css = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8');
    const rules = css.match(
      /body:has\([^{]*(?:meal-input|data-onboarding-wizard)[^{]*\{[^}]*\}/g
    );
    expect(rules).toHaveLength(2);
    const style = document.createElement('style');
    style.textContent = rules?.join('\n') ?? '';
    document.head.append(style);
    const composer = document.createElement('textarea');
    composer.id = 'meal-input';
    document.body.append(composer);
    const toastBottom = () =>
      getComputedStyle(document.body)
        .getPropertyValue('--kallo-toast-bottom')
        .trim();

    expect(toastBottom()).toBe('6.5rem');

    const { unmount } = render(
      <WizardShell initialStep={3} initialProfile={null} />
    );
    expect(toastBottom()).toBe('24px');

    unmount();
    expect(toastBottom()).toBe('6.5rem');
    composer.remove();
    style.remove();
  });

  it('uses a narrower dialog width on screen 3', () => {
    render(<WizardShell initialStep={3} initialProfile={null} />);

    expect(screen.getByRole('dialog')).toHaveClass('max-w-[58rem]');
    expect(screen.getByText('Cooking Habits')).toBeInTheDocument();
  });

  it('passes the active route locale to step 1 defaults', async () => {
    currentLocaleRef.value = 'vi';

    render(
      <WizardShell
        initialStep={1}
        initialProfile={
          {
            countryOfOrigin: 'Vietnam',
            countryOfResidence: 'Australia',
            preferredLocale: 'en',
          } as never
        }
      />
    );

    await waitFor(() =>
      expect(screenOriginPropsSpy).toHaveBeenCalledWith({
        countryOfOrigin: 'Vietnam',
        countryOfResidence: 'Australia',
        preferredLocale: 'vi',
      })
    );
  });

  it('hydrates step 1 from the transient draft and clears it after reading', async () => {
    readStepOneLocaleDraftMock.mockReturnValue({
      countryOfOrigin: 'Japan',
      countryOfResidence: 'Singapore',
      preferredLocale: 'vi',
    });

    render(<WizardShell initialStep={1} initialProfile={null} />);

    await waitFor(() =>
      expect(screenOriginPropsSpy).toHaveBeenCalledWith({
        countryOfOrigin: 'Japan',
        countryOfResidence: 'Singapore',
        preferredLocale: 'vi',
      })
    );
    expect(clearStepOneLocaleDraftMock).toHaveBeenCalledTimes(1);
  });

  it('saves the hydrated preferredLocale when the user clicks Next', async () => {
    const user = userEvent.setup();

    readStepOneLocaleDraftMock.mockReturnValue({
      countryOfOrigin: 'Japan',
      countryOfResidence: 'Singapore',
      preferredLocale: 'vi',
    });

    render(<WizardShell initialStep={1} initialProfile={null} />);

    await waitFor(() =>
      expect(screen.getByRole('button', { name: /^next$/i })).toBeEnabled()
    );

    await user.click(screen.getByRole('button', { name: /^next$/i }));

    await waitFor(() =>
      expect(saveOnboardingScreenMock).toHaveBeenCalledWith(1, {
        countryOfOrigin: 'Japan',
        countryOfResidence: 'Singapore',
        preferredLocale: 'vi',
      })
    );
  });

  // The account holds the language push text is written in and the phone
  // app follows: skipping the countries must not drop it.
  it('keeps the page language when step 1 is skipped', async () => {
    const user = userEvent.setup();
    currentLocaleRef.value = 'vi';
    render(<WizardShell initialStep={1} initialProfile={null} />);

    await user.click(screen.getByRole('button', { name: /^skip$/i }));

    await waitFor(() =>
      expect(saveOnboardingScreenMock).toHaveBeenCalledWith(1, {
        preferredLocale: 'vi',
      })
    );
  });

  it('keeps the language picked on step 1 when it is skipped mid-switch', async () => {
    const user = userEvent.setup();
    readStepOneLocaleDraftMock.mockReturnValue({
      countryOfOrigin: null,
      countryOfResidence: null,
      preferredLocale: 'vi',
    });
    render(<WizardShell initialStep={1} initialProfile={null} />);

    await user.click(screen.getByRole('button', { name: /^skip$/i }));

    // The page is still on English: the picked Vietnamese wins.
    await waitFor(() =>
      expect(saveOnboardingScreenMock).toHaveBeenCalledWith(1, {
        preferredLocale: 'vi',
      })
    );
  });

  it('skips a later step without posting anything', async () => {
    const user = userEvent.setup();
    render(<WizardShell initialStep={3} initialProfile={null} />);

    await user.click(screen.getByRole('button', { name: /^skip$/i }));

    await waitFor(() =>
      expect(saveOnboardingScreenMock).toHaveBeenCalledWith(3, {})
    );
  });

  it('keeps the step and its answers when a save fails, with the error left-aligned above the actions', async () => {
    const user = userEvent.setup();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    readStepOneLocaleDraftMock.mockReturnValue({
      countryOfOrigin: 'Japan',
      countryOfResidence: 'Singapore',
      preferredLocale: 'vi',
    });
    saveOnboardingScreenMock.mockRejectedValueOnce(new Error('offline'));
    render(<WizardShell initialStep={1} initialProfile={null} />);
    const next = screen.getByRole('button', { name: /^next$/i });
    await waitFor(() => expect(next).toBeEnabled());

    await user.click(next);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('saveErrorRetry');
    expect(alert).toHaveClass('text-left', 'text-kallo-error');
    expect(alert).not.toHaveClass('text-right');
    expect(
      alert.compareDocumentPosition(
        screen.getByRole('button', { name: /back/i })
      ) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      alert.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(toastErrorMock).toHaveBeenCalledTimes(1);
    expect(toastErrorMock).toHaveBeenCalledWith('saveError');
    expect(screen.getByText('Origin')).toBeInTheDocument();
    expect(next).toBeEnabled();
    expect(next).toHaveAccessibleDescription('saveErrorRetry');

    await user.click(next);

    await waitFor(() =>
      expect(screen.getByText('Body Metrics & Targets')).toBeInTheDocument()
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(saveOnboardingScreenMock).toHaveBeenLastCalledWith(1, {
      countryOfOrigin: 'Japan',
      countryOfResidence: 'Singapore',
      preferredLocale: 'vi',
    });
  });

  it('spins only Skip while a skip saves, with Back, Skip and Next all held', async () => {
    const user = userEvent.setup();
    let finishSave: () => void = () => {};
    saveOnboardingScreenMock.mockImplementationOnce(
      () => new Promise<void>((resolve) => (finishSave = resolve))
    );
    render(<WizardShell initialStep={2} initialProfile={null} />);
    const back = screen.getByRole('button', { name: /back/i });
    const skip = screen.getByRole('button', { name: /^skip$/i });
    const next = screen.getByRole('button', { name: /^next$/i });
    expect(back).toBeEnabled();

    await user.click(skip);

    expect(skip).toHaveAttribute('aria-busy', 'true');
    expect(skip.querySelector('.animate-spin')).not.toBeNull();
    expect(next).toHaveAttribute('aria-busy', 'false');
    expect(next.querySelector('.animate-spin')).toBeNull();
    expect(back).toBeDisabled();
    expect(skip).toBeDisabled();
    expect(next).toBeDisabled();

    await user.click(skip);
    expect(saveOnboardingScreenMock).toHaveBeenCalledTimes(1);

    finishSave();
    await waitFor(() =>
      expect(screen.getByText('Cooking Habits')).toBeInTheDocument()
    );
    const skipAfter = screen.getByRole('button', { name: /^skip$/i });
    expect(skipAfter).toBeEnabled();
    expect(skipAfter).toHaveAttribute('aria-busy', 'false');
    expect(screen.getByRole('button', { name: /back/i })).toBeEnabled();
  });

  it('spins only Next while a step saves and ignores a second press', async () => {
    const user = userEvent.setup();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    readStepOneLocaleDraftMock.mockReturnValue({
      countryOfOrigin: 'Japan',
      countryOfResidence: 'Singapore',
      preferredLocale: 'vi',
    });
    let failSave: (error: Error) => void = () => {};
    saveOnboardingScreenMock.mockImplementationOnce(
      () => new Promise<void>((_, reject) => (failSave = reject))
    );
    render(<WizardShell initialStep={1} initialProfile={null} />);
    const next = screen.getByRole('button', { name: /^next$/i });
    const skip = screen.getByRole('button', { name: /^skip$/i });
    await waitFor(() => expect(next).toBeEnabled());

    await user.click(next);
    await user.click(next);

    expect(saveOnboardingScreenMock).toHaveBeenCalledTimes(1);
    expect(next).toHaveAttribute('aria-busy', 'true');
    expect(next.querySelector('.animate-spin')).not.toBeNull();
    expect(skip).toHaveAttribute('aria-busy', 'false');
    expect(skip.querySelector('.animate-spin')).toBeNull();
    expect(skip).toBeDisabled();

    failSave(new Error('offline'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'saveErrorRetry'
    );
    expect(next).toBeEnabled();
    expect(next).toHaveAttribute('aria-busy', 'false');
    expect(next.querySelector('.animate-spin')).toBeNull();
    expect(skip).toBeEnabled();
    expect(screen.getByText('Origin')).toBeInTheDocument();
  });

  it('stays on the last step when its skip cannot be saved', async () => {
    const user = userEvent.setup();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const onComplete = vi.fn();
    saveOnboardingScreenMock.mockRejectedValueOnce(new Error('offline'));
    render(
      <WizardShell
        initialStep={3}
        initialProfile={null}
        onComplete={onComplete}
      />
    );

    await user.click(screen.getByRole('button', { name: /^skip$/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'saveErrorRetry'
    );
    expect(toastErrorMock).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Cooking Habits')).toBeInTheDocument();
    expect(onComplete).not.toHaveBeenCalled();
  });
});
