import { Camera, Pencil, Pizza, Plus, Zap } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { PopoverAnchor } from '@/components/ui/popover';
import type { CheatIntensity } from '@/lib/core/types/cheat';
import { cn } from '@/lib/core/ui/cn';
import type { InputMode } from '@/lib/domain/logging/types';
import { ComposerRoundButton } from '../composer-round-button';

export const MODE_ICONS = {
  normal: Zap,
  cheat: Pizza,
  manual: Pencil,
  barcode: Camera,
};

interface ModeButtonsProps {
  mode: InputMode;
  intensity: CheatIntensity;
  expanded: boolean;
  disabled?: boolean;
  id: string;
  open: boolean;
  onOpen: (button: HTMLButtonElement) => void;
}

export function ModeButtons({
  mode,
  intensity,
  expanded,
  disabled,
  id,
  open,
  onOpen,
}: ModeButtonsProps) {
  const t = useTranslations('logging');
  const title = t('modePicker.ariaLabel');
  const level = mode === 'cheat' && t(`cheatIntensity.${intensity}`);
  const name = t(`mode.${mode}`);
  const spoken = level ? `${name} ${level}` : name;
  const Icon = MODE_ICONS[mode];
  const trigger = {
    'aria-haspopup': 'menu' as const,
    'aria-controls': open ? id : undefined,
    'aria-expanded': open,
    onMouseDown: (event: React.MouseEvent) => event.preventDefault(),
    onClick: (event: React.MouseEvent<HTMLButtonElement>) => {
      onOpen(event.currentTarget);
    },
    onKeyDown: (event: React.KeyboardEvent<HTMLButtonElement>) => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      event.currentTarget.click();
    },
  };

  return (
    <PopoverAnchor asChild>
      <div
        className={cn(
          'relative @container flex h-11 min-w-0 items-center',
          mode === 'manual' && !expanded ? 'w-11 shrink-0' : 'flex-1'
        )}
      >
        <ComposerRoundButton
          {...trigger}
          disabled={disabled}
          aria-label={title}
          aria-description={spoken}
          className="pointer-events-auto"
        >
          <Plus
            aria-hidden
            className={cn(
              'absolute size-icon-primary motion-safe:transition-[opacity,scale] motion-reduce:transition-none',
              expanded
                ? 'delay-100 duration-300'
                : 'scale-60 opacity-0 duration-150'
            )}
          />
          <Icon
            aria-hidden
            className={cn(
              'pointer-events-none absolute size-icon-primary motion-safe:transition-transform motion-safe:duration-400 motion-safe:ease-[cubic-bezier(0.2,0.8,0.2,1)]',
              expanded && 'translate-x-[38px] delay-[45ms]'
            )}
          />
        </ComposerRoundButton>
        <button
          {...trigger}
          type="button"
          disabled={!expanded}
          aria-hidden={!expanded}
          aria-label={spoken}
          className={cn(
            'flex h-11 min-w-0 items-center rounded-full pl-8 text-base text-kallo-text outline-kallo-text @max-[174px]:text-sm @max-[160px]:text-detail motion-safe:transition-[opacity,translate,visibility]',
            expanded
              ? 'pointer-events-auto delay-100 duration-300'
              : 'invisible -translate-x-2 opacity-0 duration-150'
          )}
        >
          <span className="flex h-6 flex-wrap gap-x-1 overflow-hidden whitespace-nowrap leading-6">
            <span>{name}</span>
            {level && <span className="text-kallo-text-muted">{level}</span>}
          </span>
        </button>
      </div>
    </PopoverAnchor>
  );
}
