import { DsCard, DsMeta, DsSection } from './specimen';

const RAMP = [
  {
    role: 'text-display',
    sample: 'Track meals',
    className: 'font-serif text-display',
    metrics: 'clamp(32–64px) · lh 1.05 · tracking -0.023em · Lora 400',
    use: 'Hero headline only',
  },
  {
    role: 'text-h1',
    sample: 'Your week in food',
    className: 'font-serif text-h1',
    metrics: '48px · lh 1.1 · tracking -0.021em · Lora 400',
    use: 'Page titles',
  },
  {
    role: 'text-h2',
    sample: 'Consistency map',
    className: 'font-serif text-h2',
    metrics: '36px · lh 1.15 · tracking -0.014em · Lora 400',
    use: 'Section titles',
  },
  {
    role: 'text-h3',
    sample: 'Today at a glance',
    className: 'font-serif text-h3',
    metrics: '28px · lh 1.2 · tracking -0.011em · Lora 400',
    use: 'Card titles, feature titles',
  },
  {
    role: 'text-h4',
    sample: 'Protein this week',
    className: 'font-serif text-h4',
    metrics: '22px · lh 1.3 · Lora 400',
    use: 'Sub-blocks inside cards',
  },
  {
    role: 'text-lg',
    sample: 'Describe a meal the way you would tell a friend.',
    className: 'text-lg text-kallo-text-muted',
    metrics: '18px · sans',
    use: 'Lead paragraphs',
  },
  {
    role: 'text-caption',
    sample: 'Weight basis — cooked, drained',
    className: 'text-caption text-kallo-text-muted',
    metrics: '13px · lh 1.4 · sans 500',
    use: 'Docs and landing page only',
  },
  {
    role: 'text-2xs',
    sample: 'On this page',
    className: 'text-2xs text-kallo-stone',
    metrics: '11px · lh 1.35 · sans',
    use: 'Docs only',
  },
] as const;

const APP_ROLES = [
  {
    role: 'Primary',
    size: 16,
    sample: 'Phở tái nạm',
    className: 'text-base',
    classes: 'text-base, or text-body (15 on touch)',
    use: 'What the person reads first: meal and ingredient names, calories, what they typed, posts',
  },
  {
    role: 'Supporting',
    size: 14,
    sample: 'P:37g  C:61g  F:13g',
    className: 'text-sm text-kallo-text-muted',
    classes: 'text-sm, or text-detail (13 on touch)',
    use: 'Macros beside a name, times, descriptions, form labels, buttons, tabs',
  },
  {
    role: 'Navigation',
    size: 14,
    sample: 'Week 1  Jan 1 – 2',
    className: 'text-sm',
    classes: 'text-sm, or text-detail (13 on touch)',
    use: 'Sidebar rows, the calendar tree, Settings pages',
  },
  {
    role: 'Small label',
    size: 12,
    sample: 'Recent meals',
    className: 'text-kallo-text-muted text-xs',
    classes: 'text-xs, or text-label (11 on touch)',
    use: 'Section labels, chart ticks, legends, chips, counts',
  },
] as const;

export function TypographySection() {
  return (
    <DsSection
      accent="never bold Lora"
      eyebrow="Typography"
      id="typography"
      intro="Two typefaces with strict jobs, on Anthropic's ramp (64/48/36/28/22, tightening leading as size grows). Lora (serif) carries every headline, number above 18px, and quoted meal string — always weight 400 or lighter, except dialog and landing page titles, which are medium (500). Be Vietnam Pro (sans) carries every button, label, and paragraph below 18px. Sentence case everywhere; UPPERCASE only in small section labels: 12px in the app, the 10px eyebrow elsewhere."
      title="Two faces,"
    >
      <DsCard title="Signed-in app: three sizes on a computer">
        <p className="mb-6 max-w-2xl text-kallo-text-muted text-sm leading-relaxed">
          On Logging the left side is navigation at 14. The right side is the
          feed: 16 for primary text, 14 for details, 12 for small labels. Big
          figures and titles keep their own sizes.
        </p>
        <div className="space-y-5">
          {APP_ROLES.map((r) => (
            <div key={r.role}>
              <p className={r.className}>{r.sample}</p>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-4">
                <DsMeta>
                  {r.role}, {r.size}px: {r.classes}
                </DsMeta>
                <p className="text-2xs text-kallo-text-muted">{r.use}</p>
              </div>
            </div>
          ))}
        </div>
      </DsCard>

      <DsCard title="The ramp — each utility carries size, leading, tracking and weight">
        <div className="space-y-6">
          {RAMP.map((r) => (
            <div key={r.role}>
              <p className={r.className}>{r.sample}</p>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-4">
                <DsMeta>
                  {r.role} — {r.metrics}
                </DsMeta>
                <p className="text-2xs text-kallo-text-muted">{r.use}</p>
              </div>
            </div>
          ))}
        </div>
      </DsCard>

      <DsCard title="Signature moves">
        <div className="space-y-8">
          <div>
            <h3 className="font-serif text-h2">
              Track Vietnamese meals{' '}
              <span className="italic-accent">without the guesswork</span>
            </h3>
            <DsMeta>
              .italic-accent — second clause in italic 300 at the tan accent
            </DsMeta>
          </div>
          <div>
            <p className="eyebrow">This week</p>
            <DsMeta>
              .eyebrow — 10px, 700, uppercase, 0.2em tracking. One per section,
              max two per screen
            </DsMeta>
          </div>
          <div>
            <p className="font-serif text-h1 tabular-nums">
              1,950 <span className="text-h4 text-kallo-text-muted">kcal</span>
            </p>
            <DsMeta>
              Numbers — Lora, tabular-nums, one whole number, never a range or a
              decimal
            </DsMeta>
          </div>
          <div>
            <p className="font-serif text-lg leading-relaxed">
              &ldquo;2 mực kho mặn + 50gr nạc dăm luộc + 1 chén cơm + canh
              chua&rdquo;
            </p>
            <DsMeta>
              Meal quote — the user&rsquo;s words in Lora with curly quotes,
              diacritics always preserved
            </DsMeta>
          </div>
        </div>
      </DsCard>
    </DsSection>
  );
}
