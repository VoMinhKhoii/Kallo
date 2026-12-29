import 'server-only';
import { createHash } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { db } from '@/lib/infra/db/client';
import { emailTemplates } from '@/lib/infra/db/schema';
import { EMAIL_TEMPLATE_CATALOG } from './templates/catalog';
import type { EmailLocale } from './templates/layout';
import { EMAIL_TEMPLATE_KEYS } from './templates/ref';

const LOCALES: EmailLocale[] = ['en', 'vi'];

let lastSyncedHash: string | null = null;

export function templateDefaultRows() {
  return EMAIL_TEMPLATE_KEYS.flatMap((key) => {
    const definition = EMAIL_TEMPLATE_CATALOG[key];
    const placeholders = Object.fromEntries(
      definition.variables.map((variable) => [
        variable.name,
        `{{${variable.name}}}`,
      ])
    );
    return LOCALES.map((locale) => {
      const message = definition.render(locale, placeholders);
      const examples = definition.examples?.(locale);
      return {
        key,
        locale,
        description: definition.description,
        variables: definition.variables.map((variable) => {
          const example = examples?.[variable.name];
          return example && variable.name !== 'greeting'
            ? { ...variable, example }
            : variable;
        }),
        defaultSubject: message.subject,
        defaultHtml: message.html,
        defaultText: message.text,
      };
    });
  });
}

export async function syncEmailTemplateDefaults(): Promise<number> {
  const rows = templateDefaultRows();
  const hash = createHash('sha256').update(JSON.stringify(rows)).digest('hex');
  if (hash === lastSyncedHash) return 0;
  const changed = await db
    .insert(emailTemplates)
    .values(rows)
    .onConflictDoUpdate({
      target: [emailTemplates.key, emailTemplates.locale],
      set: {
        description: sql`excluded.description`,
        variables: sql`excluded.variables`,
        defaultSubject: sql`excluded.default_subject`,
        defaultHtml: sql`excluded.default_html`,
        defaultText: sql`excluded.default_text`,
        defaultsSyncedAt: sql`now()`,
      },
      setWhere: sql`(
        ${emailTemplates.description},
        ${emailTemplates.variables},
        ${emailTemplates.defaultSubject},
        ${emailTemplates.defaultHtml},
        ${emailTemplates.defaultText}
      ) IS DISTINCT FROM (
        excluded.description,
        excluded.variables,
        excluded.default_subject,
        excluded.default_html,
        excluded.default_text
      )`,
    })
    .returning({ key: emailTemplates.key });
  lastSyncedHash = hash;
  return changed.length;
}
