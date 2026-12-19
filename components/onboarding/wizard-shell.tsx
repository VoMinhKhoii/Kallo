'use client';

import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useKeyedAction } from '@/hooks/ui/use-async-action';
import { defaultLocale, type Locale } from '@/i18n/config';
import { useRouter } from '@/i18n/navigation';
import type { getOnboardingProfile } from '@/lib/domain/onboarding/actions';
import { saveOnboardingScreen } from '@/lib/domain/onboarding/actions';
import { WIZARD_DEFAULTS } from '@/lib/domain/onboarding/constants';
import { buildStepOneDefaults } from '@/lib/domain/onboarding/steps/step-one-defaults';
import {
  clearStepOneLocaleDraft,
  readStepOneLocaleDraft,
  type StepOneLocaleDraft,
} from '@/lib/domain/onboarding/steps/step-one-locale-draft';
import { ScreenBodyMetrics, type ScreenOneData } from './screen-body-metrics';
import { ScreenCooking } from './screen-cooking';
import { ScreenOrigin } from './screen-origin';
import { StepIndicator } from './step-indicator';
import { type WizardAction, WizardFooter } from './wizard-footer';

type ProfileRow = NonNullable<Awaited<ReturnType<typeof getOnboardingProfile>>>;

interface WizardShellProps {
  initialStep: number;
  initialProfile: ProfileRow | null;
  onClose?: () => void;
  onComplete?: () => void;
}

const TOTAL_STEPS = 3;

function parseAggression(
  raw: string | null | undefined,
  fallback: number
): number {
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isNaN(n) ? fallback : n;
}

function buildScreenOneDefaults(profile: ProfileRow | null) {
  return {
    biologicalSex: (profile?.biologicalSex as 'male' | 'female') ?? undefined,
    weightKg: profile?.weightKg ? Number(profile.weightKg) : undefined,
    heightCm: profile?.heightCm ?? undefined,
    age: profile?.age ?? undefined,
    activityLevel:
      (profile?.activityLevel as
        | 'sedentary'
        | 'light'
        | 'moderate'
        | 'very_active') ?? WIZARD_DEFAULTS.activityLevel,
    goal:
      (profile?.goal as 'cutting' | 'bulking' | 'maintaining') ??
      WIZARD_DEFAULTS.goal,
    aggression: parseAggression(
      profile?.aggression,
      WIZARD_DEFAULTS.aggression
    ),
    carbSplit:
      (profile?.carbSplit as 'moderate_carb' | 'lower_carb' | 'higher_carb') ??
      WIZARD_DEFAULTS.carbSplit,
    deficitOverride: WIZARD_DEFAULTS.deficitOverride,
  };
}

export function WizardShell({
  initialStep,
  initialProfile,
  onClose,
  onComplete,
}: WizardShellProps) {
  const activeLocale = useLocale();
  const router = useRouter();
  const t = useTranslations('common');
  const tOnboarding = useTranslations('onboarding');
  const { pendingKey: pendingAction, run } = useKeyedAction<WizardAction>();
  const [currentStep, setCurrentStep] = useState(initialStep);
  const [direction, setDirection] = useState(0);
  const [screenData, setScreenData] = useState<
    Record<number, Record<string, unknown>>
  >({});
  const [stepOneDraft, setStepOneDraft] = useState<StepOneLocaleDraft | null>(
    null
  );
  const [hasHydratedStepOneDraft, setHasHydratedStepOneDraft] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const modalMaxWidthClass =
    currentStep === 1
      ? 'max-w-4xl'
      : currentStep === 2
        ? 'max-w-6xl'
        : 'max-w-[58rem]';

  // Scroll affordance: fade gradient when content overflows
  const contentRef = useRef<HTMLDivElement>(null);
  const [showScrollGradient, setShowScrollGradient] = useState(false);

  const updateScrollGradient = useCallback(() => {
    const el = contentRef.current;
    if (!el) return;
    const hasMoreToScroll =
      el.scrollHeight > el.clientHeight &&
      el.scrollTop + el.clientHeight < el.scrollHeight - 10;
    setShowScrollGradient(hasMoreToScroll);
  }, []);

  useEffect(() => {
    updateScrollGradient();
    const el = contentRef.current;
    if (!el) return;

    el.addEventListener('scroll', updateScrollGradient, { passive: true });
    return () => el.removeEventListener('scroll', updateScrollGradient);
  }, [updateScrollGradient]);

  // Re-check gradient when step changes (new screen may have different height)
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-check after screen transition
  useEffect(() => {
    const timer = setTimeout(updateScrollGradient, 150);
    return () => clearTimeout(timer);
  }, [currentStep, updateScrollGradient]);

  useEffect(() => {
    const draft = readStepOneLocaleDraft();
    setStepOneDraft(draft);
    if (draft) {
      clearStepOneLocaleDraft();
    }
    setHasHydratedStepOneDraft(true);
  }, []);

  const handleScreenChange = useCallback(
    (step: number, data: Record<string, unknown>) => {
      setScreenData((prev) => ({ ...prev, [step]: data }));
    },
    []
  );

  const finishWizard = () => {
    if (onComplete) {
      onComplete();
    } else {
      router.push('/logging');
    }
  };

  const advance = (action: WizardAction, data: Record<string, unknown>) => {
    void run(action, async () => {
      setDirection(1);
      setSaveFailed(false);
      try {
        await saveOnboardingScreen(currentStep, data);
      } catch (error) {
        console.error(error);
        setSaveFailed(true);
        toast.error(tOnboarding('saveError'));
        return;
      }
      if (currentStep >= TOTAL_STEPS) {
        finishWizard();
      } else {
        setCurrentStep((prev) => prev + 1);
      }
    });
  };

  const handleNext = () => {
    const data = screenData[currentStep];
    if (data) advance('next', data);
  };

  // Skipping the countries keeps the language picked above them (or the
  // page's): the account holds the language push text is written in.
  const handleSkip = () =>
    advance(
      'skip',
      currentStep === 1
        ? { preferredLocale: screenData[1]?.preferredLocale ?? activeLocale }
        : {}
    );

  const handleBack = () => {
    setSaveFailed(false);
    setDirection(-1);
    setCurrentStep((prev) => prev - 1);
  };

  // Merge in-memory screenData (from previous edits) with DB defaults.
  // This preserves typed inputs when navigating back.
  const screenOneDefaults = screenData[1]
    ? {
        countryOfOrigin:
          (screenData[1].countryOfOrigin as string | null) ?? null,
        countryOfResidence:
          (screenData[1].countryOfResidence as string | null) ?? null,
        preferredLocale:
          (screenData[1].preferredLocale as Locale | undefined) ??
          defaultLocale,
      }
    : buildStepOneDefaults({
        activeLocale,
        countryOfOrigin: initialProfile?.countryOfOrigin ?? null,
        countryOfResidence: initialProfile?.countryOfResidence ?? null,
        draft: stepOneDraft,
        profilePreferredLocale: initialProfile?.preferredLocale ?? null,
      });

  const screenTwoDefaults = screenData[2]
    ? {
        ...buildScreenOneDefaults(initialProfile),
        ...(screenData[2] as Partial<ScreenOneData>),
      }
    : buildScreenOneDefaults(initialProfile);

  const screenThreeDefaults = screenData[3]
    ? {
        oilUsage:
          (screenData[3].oilUsage as 'minimal' | 'normal' | 'heavy') ??
          undefined,
        defaultRicePortion:
          (screenData[3].defaultRicePortion as 'small' | 'medium' | 'large') ??
          undefined,
        defaultProteinPortion:
          (screenData[3].defaultProteinPortion as
            | 'small'
            | 'medium'
            | 'large') ?? undefined,
        brothConsumption:
          (screenData[3].brothConsumption as
            | 'leave_it'
            | 'some'
            | 'finish_it') ?? undefined,
      }
    : {
        oilUsage:
          (initialProfile?.oilUsage as 'minimal' | 'normal' | 'heavy') ??
          undefined,
        defaultRicePortion:
          (initialProfile?.defaultRicePortion as
            | 'small'
            | 'medium'
            | 'large') ?? undefined,
        defaultProteinPortion:
          (initialProfile?.defaultProteinPortion as
            | 'small'
            | 'medium'
            | 'large') ?? undefined,
        brothConsumption:
          (initialProfile?.brothConsumption as
            | 'leave_it'
            | 'some'
            | 'finish_it') ?? undefined,
      };

  const isNextDisabled = pendingAction !== null || !screenData[currentStep];

  return (
    <div
      data-onboarding-wizard
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-kallo-ink/20 p-4 font-sans-display backdrop-blur-sm transition-[padding] duration-200 sm:p-6 ${
        saveFailed ? '[@media(min-width:1024px)_and_(pointer:fine)]:pb-24' : ''
      }`}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        role="dialog"
        aria-label={tOnboarding('stepOf', {
          current: currentStep,
          total: TOTAL_STEPS,
        })}
        aria-modal="true"
        className={`flex max-h-[min(92dvh,100%)] w-full ${modalMaxWidthClass} flex-col overflow-hidden rounded-[28px] bg-card shadow-2xl`}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-kallo-border/60 border-b px-6 py-4">
          <StepIndicator currentStep={currentStep} totalSteps={TOTAL_STEPS} />
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t('close')}
              className="-mr-2 rounded-full p-2 text-[#8B8682] transition-colors hover:bg-kallo-border/50 hover:text-kallo-text"
            >
              <X className="size-icon-primary" />
            </button>
          )}
        </div>

        {/* Content with scroll affordance */}
        <div
          ref={contentRef}
          className="relative min-h-0 flex-1 overflow-y-auto overscroll-y-contain p-5 sm:p-6 lg:p-7"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={currentStep}
              className="min-h-full"
              initial={{ opacity: 0, x: direction * 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction * -20 }}
              transition={{
                type: 'spring',
                stiffness: 400,
                damping: 40,
              }}
            >
              {currentStep === 1 && hasHydratedStepOneDraft && (
                <ScreenOrigin
                  defaultValues={screenOneDefaults}
                  onChange={(data) =>
                    handleScreenChange(
                      1,
                      data as unknown as Record<string, unknown>
                    )
                  }
                />
              )}
              {currentStep === 2 && (
                <ScreenBodyMetrics
                  defaultValues={screenTwoDefaults}
                  onChange={(data: ScreenOneData) =>
                    handleScreenChange(
                      2,
                      data as unknown as Record<string, unknown>
                    )
                  }
                />
              )}
              {currentStep === 3 && (
                <ScreenCooking
                  defaultValues={screenThreeDefaults}
                  onChange={(data) =>
                    handleScreenChange(
                      3,
                      data as unknown as Record<string, unknown>
                    )
                  }
                />
              )}
            </motion.div>
          </AnimatePresence>

          {/* Bottom fade gradient — hints more content below */}
          {showScrollGradient && (
            <div className="pointer-events-none absolute right-0 bottom-0 left-0 h-12 bg-gradient-to-t from-card to-transparent" />
          )}
        </div>

        <WizardFooter
          isFirstStep={currentStep <= 1}
          isLastStep={currentStep >= TOTAL_STEPS}
          pendingAction={pendingAction}
          isNextDisabled={isNextDisabled}
          saveError={saveFailed ? tOnboarding('saveErrorRetry') : null}
          onBack={handleBack}
          onSkip={handleSkip}
          onNext={handleNext}
        />
      </motion.div>
    </div>
  );
}
