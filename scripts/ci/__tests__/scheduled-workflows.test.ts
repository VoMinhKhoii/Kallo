import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const WORKFLOWS = resolve('.github/workflows');

function readWorkflow(name: string): string {
  return readFileSync(resolve(WORKFLOWS, name), 'utf8');
}

const scheduled = readdirSync(WORKFLOWS).filter((name) =>
  /^ {2}schedule:$/m.test(readWorkflow(name))
);

describe('scheduled workflows', () => {
  it('finds the workflows that run on a schedule', () => {
    expect(scheduled).toEqual(
      expect.arrayContaining([
        'account-deletion-retry.yml',
        'card-index-refresh.yml',
        'review-guardrail.yml',
      ])
    );
  });

  it.each(scheduled)(
    '%s declares no environment, whose approval a scheduled run would wait for until the next run cancels it',
    (name) => {
      expect(/^\s+environment:/m.test(readWorkflow(name))).toBe(false);
    }
  );

  it('runs the account deletion retry from main only', () => {
    expect(readWorkflow('account-deletion-retry.yml')).toContain(
      "if: github.ref == 'refs/heads/main'"
    );
  });
});
