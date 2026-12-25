/**
 * The look every web dialog shares — the card, the Lora title and the muted
 * line under it — so a change here reaches the form dialogs
 * (`ResponsiveModal`: Log weight, Share meal, Add friend) and every confirm
 * (`ConfirmDialog`) at once. Only the look is shared: a confirm stays a Radix
 * AlertDialog (no outside-click close, announced as an alert) and a form stays
 * a Dialog that becomes a bottom sheet on phones.
 *
 * Classes, not components, because the two Radix families have their own
 * Content/Title/Description parts; each caller adds only its own layout.
 * The two footer actions are Edit meal's: a quiet one (Cancel) that is bare
 * until hovered, and the one filled answer in the umber primary.
 */
export const dialogShell = {
  card: 'rounded-2xl border-kallo-border/60 bg-card text-kallo-text',
  title: 'font-medium font-serif text-[22px] text-kallo-text leading-snug',
  description: 'font-sans-display text-[13px] text-kallo-text-muted',
  error: 'text-left font-sans-display text-[13px] leading-5 text-kallo-error',
  quietAction:
    'inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-kallo-text-muted text-sm transition-colors hover:bg-kallo-hover/50 hover:text-kallo-text disabled:pointer-events-none disabled:opacity-60',
  primaryAction:
    'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-kallo-btn px-4 py-2 font-medium text-kallo-btn-ink text-sm transition-colors hover:bg-kallo-btn-hover disabled:pointer-events-none disabled:opacity-60',
} as const;
