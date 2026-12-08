import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/infra/db/client', () => ({ db: {} }));

import { templateDefaultRows } from '@/lib/infra/email/template-defaults';
import { overrideProblem } from '@/lib/infra/email/template-overrides';
import { EMAIL_TEMPLATE_KEYS } from '@/lib/infra/email/templates/ref';

describe('email template defaults for the admin console', () => {
  const rows = templateDefaultRows();

  it('lists every template key in both languages', () => {
    expect(rows).toHaveLength(EMAIL_TEMPLATE_KEYS.length * 2);
    expect(new Set(rows.map((r) => `${r.key}:${r.locale}`)).size).toBe(
      rows.length
    );
  });

  it('renders defaults with placeholders that would pass as an edited version', () => {
    for (const row of rows) {
      const problem = overrideProblem(row.key, {
        subject: row.defaultSubject,
        html: row.defaultHtml,
        text: row.defaultText,
      });
      expect(problem, `${row.key}:${row.locale}`).toBeNull();
      expect(row.description.length).toBeGreaterThan(10);
    }
  });
});
