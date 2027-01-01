import { Beer, Droplet, Drumstick, type LucideIcon, Wheat } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Slider } from '@/components/ui/slider';
import type { CheatSlider } from '@/lib/core/types/cheat';
import { cn } from '@/lib/core/ui/cn';
import { CHEAT_SLIDER_COLORS } from '@/lib/domain/cheat/slider-nutrition';

const CHEAT_SLIDER_ICONS: Record<CheatSlider['key'], LucideIcon> = {
  protein: Drumstick,
  carbs: Wheat,
  fat: Droplet,
  drinks: Beer,
};

export function CheatSliderRow({
  slider,
  level,
  onChange,
}: {
  slider: CheatSlider;
  level: number;
  onChange: (level: number) => void;
}) {
  const t = useTranslations('logging.cheatSliders');
  const color = CHEAT_SLIDER_COLORS[slider.key];
  const Icon = CHEAT_SLIDER_ICONS[slider.key];
  const stops = [...slider.anchors].sort((a, b) => a.level - b.level);

  const onStop = level % 2 === 0;
  const betweenLow = onStop ? -1 : level - 1;
  const betweenHigh = onStop ? -1 : level + 1;

  const valueText = onStop
    ? (stops.find((s) => s.level === level)?.label ?? slider.label)
    : t('between', {
        low: stops.find((s) => s.level === betweenLow)?.label ?? '',
        high: stops.find((s) => s.level === betweenHigh)?.label ?? '',
      });

  const renderStop = (
    anchor: (typeof stops)[number],
    side: 'top' | 'bottom'
  ) => {
    const isExact = onStop && anchor.level === level;
    const isBetween =
      anchor.level === betweenLow || anchor.level === betweenHigh;
    const isLeftEdge = anchor.level === 0;
    const isRightEdge = anchor.level === 10;

    return (
      <button
        key={anchor.level}
        type="button"
        aria-pressed={isExact}
        onClick={() => onChange(anchor.level)}
        className={cn(
          'absolute w-[5rem] cursor-pointer text-label leading-tight transition-colors sm:w-[7.5rem]',
          side === 'top' ? 'bottom-0 pb-3' : 'top-0 pt-3',
          isLeftEdge ? 'text-left' : isRightEdge ? 'text-right' : 'text-center',
          isExact
            ? 'font-semibold text-kallo-text'
            : isBetween
              ? 'text-kallo-text'
              : 'text-kallo-text-muted hover:text-kallo-text'
        )}
        style={{
          left: `${anchor.level * 10}%`,
          transform: isLeftEdge
            ? 'translateX(0)'
            : isRightEdge
              ? 'translateX(-100%)'
              : 'translateX(-50%)',
        }}
      >
        {anchor.label}
      </button>
    );
  };

  return (
    <div className="font-sans-display">
      <div className="mb-1 flex items-center gap-1.5 [&>svg]:size-icon-small [&>svg]:shrink-0">
        <Icon aria-hidden style={{ color }} />
        <span className="font-medium text-kallo-text text-sm desk:text-base">
          {slider.label}
        </span>
      </div>
      <div className="relative">
        <div className="relative h-14">
          {stops.map((anchor, i) =>
            i % 2 === 0 ? renderStop(anchor, 'top') : null
          )}
        </div>
        <Slider
          data-vaul-no-drag
          min={0}
          max={10}
          step={1}
          value={[level]}
          onValueChange={(values) => onChange(values[0] ?? 0)}
          aria-label={slider.label}
          aria-valuetext={valueText}
        />
        <div className="relative h-14">
          {stops.map((anchor, i) =>
            i % 2 === 1 ? renderStop(anchor, 'bottom') : null
          )}
        </div>
      </div>
    </div>
  );
}
