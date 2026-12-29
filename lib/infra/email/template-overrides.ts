import { sql } from 'drizzle-orm';
import { db } from '@/lib/infra/db/client';
import type { EmailMessage } from './send';
import { EMAIL_TEMPLATE_CATALOG } from './templates/catalog';
import { escapeHtml } from './templates/layout';
import type { EmailTemplateKey } from './templates/ref';

export interface TemplateOverride {
  subject: string;
  html: string;
  text: string;
}

type Overrides = Map<string, TemplateOverride>;
type Loader = () => Promise<Overrides>;

const FRESH_MS = 60_000;
const FAILURE_RETRY_MS = 15_000;
const LOOKUP_TIMEOUT_MS = 250;

let cache: { overrides: Overrides; expiresAt: number } | null = null;
let inflight: Promise<Overrides> | null = null;

const keyOf = (key: string, locale: string) => `${key}:${locale}`;

async function loadOverridesFromDb(): Promise<Overrides> {
  const rows = (await db.execute(sql`
    SELECT key, locale, override_subject, override_html, override_text
    FROM public.email_templates
    WHERE override_enabled
  `)) as unknown as Array<{
    key: string;
    locale: string;
    override_subject: string | null;
    override_html: string | null;
    override_text: string | null;
  }>;
  return new Map(
    rows.map((row) => [
      keyOf(row.key, row.locale),
      {
        subject: row.override_subject ?? '',
        html: row.override_html ?? '',
        text: row.override_text ?? '',
      },
    ])
  );
}

async function currentOverrides(load: Loader, now: number): Promise<Overrides> {
  if (cache && cache.expiresAt > now) return cache.overrides;
  inflight ??= load()
    .then((overrides) => {
      cache = { overrides, expiresAt: Date.now() + FRESH_MS };
      return overrides;
    })
    .catch((error) => {
      console.error(
        '[email] could not load template overrides; sending defaults',
        error
      );
      cache = {
        overrides: new Map(),
        expiresAt: Date.now() + FAILURE_RETRY_MS,
      };
      return cache.overrides;
    })
    .finally(() => {
      inflight = null;
    });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<Overrides>((resolve) => {
    timer = setTimeout(
      () => resolve(cache?.overrides ?? new Map()),
      LOOKUP_TIMEOUT_MS
    );
    timer.unref?.();
  });
  try {
    return await Promise.race([inflight, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

export function overrideProblem(
  key: EmailTemplateKey,
  override: TemplateOverride
): string | null {
  if (!override.subject.trim()) return 'the subject is empty';
  if (!override.html.trim()) return 'the HTML is empty';
  if (!override.text.trim()) return 'the plain text is empty';
  for (const variable of EMAIL_TEMPLATE_CATALOG[key].variables) {
    if (!variable.required) continue;
    const pattern = new RegExp(`\\{\\{\\s*${variable.name}\\s*\\}\\}`);
    if (!pattern.test(override.html) || !pattern.test(override.text)) {
      return `{{${variable.name}}} is missing from the HTML or the plain text`;
    }
  }
  return null;
}

export function fillPlaceholders(
  template: string,
  vars: Record<string, string>,
  encode: (value: string) => string
): string {
  return template.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (match, name: string) =>
    name in vars ? encode(vars[name] ?? '') : match
  );
}

export async function applyTemplateOverride(
  message: EmailMessage,
  deps: { load?: Loader; now?: number } = {}
): Promise<EmailMessage> {
  const ref = message.template;
  if (!ref) return message;
  const overrides = await currentOverrides(
    deps.load ?? loadOverridesFromDb,
    deps.now ?? Date.now()
  );
  const override = overrides.get(keyOf(ref.key, ref.locale));
  if (!override) return message;
  const problem = overrideProblem(ref.key, override);
  if (problem) {
    console.error(
      `[email] ignoring the edited "${ref.key}" (${ref.locale}) email: ${problem}`
    );
    return message;
  }
  const raw = (value: string) => value;
  return {
    subject: fillPlaceholders(override.subject, ref.vars, raw),
    html: fillPlaceholders(override.html, ref.vars, escapeHtml),
    text: fillPlaceholders(override.text, ref.vars, raw),
    template: ref,
  };
}

export function __resetTemplateOverridesForTests() {
  cache = null;
  inflight = null;
}
