'use client';

import { type RefObject, useEffect, useRef } from 'react';
import { MentionOverlay } from '@/components/logging/input/relog/mention-overlay';
import { cn } from '@/lib/core/ui/cn';
import { MEAL_TEXT_MAX_LENGTH } from '@/lib/core/validation/meal';
import { autoResize } from '@/lib/domain/logging/meal-input-draft';
import type { MentionSegment } from '@/lib/domain/logging/relog/mentions';

interface ComposerTextFieldProps {
  quick?: boolean;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  defaultValue: string;
  placeholder: string;
  disabled?: boolean;
  expanded: boolean;
  hasMode: boolean;
  hasCamera: boolean;
  hasVoice: boolean;
  onFocus: () => void;
  onChange: (event: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  /** Fired whenever the value or caret may have moved. */
  onSync?: () => void;
  /** Coloured runs painted behind the text. Non-empty hands the glyphs to the
   *  mirror; see MentionOverlay for why that indirection exists. */
  mentionSegments?: MentionSegment[];
  isPopupOpen?: boolean;
  popupListboxId?: string;
  popupActiveDescendantId?: string;
}

/**
 * The composer's text field: an uncontrolled textarea plus the mirror that
 * tints picked dishes.
 *
 * Split out of MealInput so that file stays about composer orchestration
 * (modes, drafts, submit) rather than also owning the mention-overlay
 * plumbing.
 */
export function ComposerTextField({
  textareaRef,
  quick,
  defaultValue,
  placeholder,
  disabled,
  expanded,
  hasMode,
  hasCamera,
  hasVoice,
  onFocus,
  onChange,
  onKeyDown,
  onSync,
  mentionSegments,
  isPopupOpen,
  popupListboxId,
  popupActiveDescendantId,
}: ComposerTextFieldProps) {
  const mirrorRef = useRef<HTMLDivElement>(null);
  const hasMentions = (mentionSegments?.length ?? 0) > 0;

  useEffect(() => {
    const field = textareaRef.current;
    if (!field || typeof ResizeObserver === 'undefined') return;
    let width = 0;
    let frame = 0;
    const observer = new ResizeObserver(([entry]) => {
      const next = entry.contentRect.width;
      if (width === next) return;
      width = next;
      cancelAnimationFrame(frame);
      if (next && field.value)
        frame = requestAnimationFrame(() => autoResize(field));
    });
    observer.observe(field);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [textareaRef]);

  return (
    <div className="relative mx-5 min-w-0 [&>div]:py-3.5 [&>div]:text-base [&>div]:leading-6">
      {hasMentions && (
        <MentionOverlay
          segments={mentionSegments ?? []}
          mirrorRef={mirrorRef}
        />
      )}
      <textarea
        ref={textareaRef}
        id={quick ? undefined : 'meal-input'}
        data-meal-input=""
        aria-label={placeholder}
        maxLength={quick ? MEAL_TEXT_MAX_LENGTH : undefined}
        rows={1}
        defaultValue={defaultValue}
        onFocus={onFocus}
        onChange={onChange}
        onKeyDown={onKeyDown}
        // The caret can move without the value changing (arrows, clicks), and
        // an overlay keyed off the caret has to see that.
        onKeyUp={onSync}
        onClick={onSync}
        // Past the 200px cap the textarea scrolls itself; the mirror has to
        // follow or the painted text slides out of register.
        onScroll={(e) => {
          if (mirrorRef.current) {
            mirrorRef.current.scrollTop = e.currentTarget.scrollTop;
          }
        }}
        placeholder={placeholder}
        disabled={disabled}
        // Combobox semantics only WHILE a popup is open: announcing the
        // composer as a combobox permanently would mislabel its primary use,
        // which is free-text meal entry.
        role={isPopupOpen ? 'combobox' : undefined}
        aria-expanded={isPopupOpen ? true : undefined}
        aria-controls={isPopupOpen ? popupListboxId : undefined}
        aria-autocomplete={isPopupOpen ? 'list' : undefined}
        aria-activedescendant={
          isPopupOpen ? popupActiveDescendantId : undefined
        }
        className={cn(
          'relative block min-h-13 w-full resize-none bg-transparent py-3.5 font-normal font-sans text-base leading-6 placeholder:text-ellipsis placeholder:whitespace-nowrap placeholder:text-kallo-text-muted placeholder-shown:max-h-13 focus:outline-none disabled:opacity-50 motion-safe:placeholder-shown:transition-[padding] motion-safe:placeholder-shown:duration-400 motion-safe:placeholder-shown:ease-[cubic-bezier(0.2,0.8,0.2,1)]',
          !expanded && hasMode && 'placeholder-shown:pl-8',
          !expanded &&
            (hasVoice && hasCamera
              ? 'placeholder-shown:pr-19'
              : 'placeholder-shown:pr-8'),
          // Hand the glyphs to the mirror, but keep the real caret and the
          // selection highlight on the textarea itself.
          hasMentions
            ? 'text-transparent caret-kallo-text selection:bg-kallo-accent/30'
            : 'text-kallo-text'
        )}
      />
    </div>
  );
}
