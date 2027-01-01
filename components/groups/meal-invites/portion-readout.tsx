import { useTranslations } from 'next-intl';
import { cn } from '@/lib/core/ui/cn';
import { TOTAL_PARTS } from '@/lib/domain/social/splits/parts';

const cells = Array.from({ length: TOTAL_PARTS }, (_, i) => i + 1);

interface PortionReadoutProps {
  factor: number;
}

export function PortionReadout({ factor }: PortionReadoutProps) {
  const t = useTranslations('groups.invites');
  if (!Number.isFinite(factor) || factor <= 0 || factor >= 1) return null;

  const percent = Math.round(factor * 100);
  const otherParts = TOTAL_PARTS - Math.round(factor * TOTAL_PARTS);

  return (
    <div className="space-y-2">
      <div aria-hidden="true" className="flex items-center gap-[3px]">
        <div className="flex h-[30px] flex-1 gap-[1.5px] rounded-[10px] border-[1.5px] border-kallo-text p-[3px]">
          {cells.map((part) => (
            <span
              key={part}
              className={cn(
                'flex-1 rounded-[3px]',
                part > otherParts ? 'bg-kallo-seat-recipient' : 'bg-kallo-track'
              )}
            />
          ))}
        </div>
        <span className="h-[11px] w-1 rounded-r-[3px] bg-kallo-text" />
      </div>
      <div className="flex justify-between text-xs desk:text-sm tabular-nums leading-tight">
        <span className="text-kallo-text-muted">
          {t('restShare', { percent: 100 - percent })}
        </span>
        <span>{t('yourShare', { percent })}</span>
      </div>
    </div>
  );
}
