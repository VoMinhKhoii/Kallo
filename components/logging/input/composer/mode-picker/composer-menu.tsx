import { motion, useReducedMotion } from 'motion/react';
import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { PopoverContent } from '@/components/ui/popover';
import { cn } from '@/lib/core/ui/cn';
import { isComposingKey } from '@/lib/core/ui/input-composition';
import { slidePick, watchMenuRoom } from './slide-pick';

interface ComposerMenuProps {
  id: string;
  title: string;
  source: HTMLButtonElement | null;
  levels: boolean;
  onBack: () => void;
  onClose: () => void;
  children: ReactNode;
}

function entry(menu: HTMLElement) {
  return (
    menu.querySelector<HTMLButtonElement>('button[aria-checked="true"]') ??
    menu.querySelector<HTMLButtonElement>('button[role="menuitemradio"]')
  );
}

function keepTyping() {
  return document.activeElement?.matches('textarea[data-meal-input]');
}

export function ComposerMenu({
  id,
  title,
  source,
  levels,
  onBack,
  onClose,
  children,
}: ComposerMenuProps) {
  const [menu, setMenu] = useState<HTMLDivElement | null>(null);
  const wasNested = useRef(false);
  const opener = useRef<HTMLButtonElement | null>(null);
  const reduced = useReducedMotion();

  useLayoutEffect(() => {
    if (!source || !menu) return;
    opener.current = source;
    menu.scrollTop = 0;
    const returning = !levels && wasNested.current;
    wasNested.current = levels;
    const initial = returning
      ? (menu.querySelector<HTMLButtonElement>('[aria-haspopup="menu"]') ??
        entry(menu))
      : entry(menu);
    if (!keepTyping()) initial?.focus({ preventScroll: true });
    return watchMenuRoom(menu);
  }, [source, levels, menu]);

  useEffect(() => {
    if (!source || !menu) return;
    const navigate = (event: KeyboardEvent) => {
      if (
        isComposingKey(event) ||
        event.altKey ||
        event.metaKey ||
        event.ctrlKey
      )
        return;
      if (!menu.contains(event.target as Node) && !keepTyping()) return;
      const rows = Array.from(menu.querySelectorAll('button'));
      const current = rows.indexOf(document.activeElement as HTMLButtonElement);
      const selected = rows[current];
      const last = rows.length - 1;
      if (event.key === 'ArrowLeft' && levels) onBack();
      else if (
        event.key === 'ArrowRight' &&
        selected?.hasAttribute('aria-haspopup')
      )
        selected.click();
      else if (event.key === 'ArrowDown')
        rows[current === last ? 0 : current + 1]?.focus();
      else if (event.key === 'ArrowUp')
        rows[current <= 0 ? last : current - 1]?.focus();
      else if (event.key === 'Home') rows[0]?.focus();
      else if (event.key === 'End') rows[last]?.focus();
      else if (event.key === 'Enter' && !selected) entry(menu)?.focus();
      else if (event.key === 'Tab') onClose();
      else if (selected && event.key.length === 1 && event.key !== ' ') {
        const next = [
          ...rows.slice(current + 1),
          ...rows.slice(0, current + 1),
        ];
        const letter = event.key.toLocaleLowerCase();
        next
          .find((row) =>
            row.textContent?.trim().toLocaleLowerCase().startsWith(letter)
          )
          ?.focus();
      } else {
        if (keepTyping() && event.key.length === 1) onClose();
        return;
      }
      event.preventDefault();
      event.stopPropagation();
    };
    document.addEventListener('keydown', navigate, true);
    return () => document.removeEventListener('keydown', navigate, true);
  }, [source, menu, levels, onBack, onClose]);

  const origin = source ? source.offsetLeft + source.offsetWidth / 2 + 8 : 30;
  return (
    <PopoverContent
      ref={setMenu}
      id={id}
      role="menu"
      data-composer-menu=""
      aria-label={title}
      align="start"
      side="top"
      alignOffset={-8}
      sideOffset={-52}
      collisionPadding={8}
      onOpenAutoFocus={(event) => event.preventDefault()}
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        wasNested.current = false;
        if (document.activeElement === document.body)
          opener.current?.focus({ preventScroll: true });
      }}
      onEscapeKeyDown={(event) => {
        if (isComposingKey(event)) return event.preventDefault();
        if (!levels) return;
        event.preventDefault();
        onBack();
      }}
      onMouseDown={(event) => event.preventDefault()}
      {...slidePick}
      className={cn(
        'max-h-(--radix-popover-content-available-height) max-w-(--radix-popover-content-available-width) overflow-x-hidden overflow-y-auto overscroll-contain rounded-[26px] data-[side=bottom]:[--composer-origin-y:30px] border-0 bg-card p-2 shadow-xl data-[state=closed]:duration-100 data-[state=open]:animate-none! motion-reduce:animate-none!',
        levels
          ? 'w-[268px]'
          : 'w-max max-w-[min(24rem,var(--radix-popover-content-available-width))]'
      )}
      asChild
    >
      <motion.div
        layout={reduced ? false : 'size'}
        style={{
          transformOrigin: `${origin}px var(--composer-origin-y, calc(100% - 30px))`,
        }}
        initial={reduced ? false : { scale: 0.16, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{
          type: 'spring',
          stiffness: 504,
          damping: 45,
          opacity: { duration: 0.15 },
        }}
      >
        <motion.div
          key={String(levels)}
          initial={reduced ? false : { x: levels ? 28 : -28, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.18, delay: 0.07 }}
        >
          {children}
        </motion.div>
      </motion.div>
    </PopoverContent>
  );
}
