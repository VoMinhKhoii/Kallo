import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const workflow = readFileSync('.github/workflows/ci.yml', 'utf8');
const setup = workflow
  .split('  migrations:\n')[1]
  ?.match(/run: \|\n((?: {10}.+\n)+)/)?.[1];

describe('migration job setup', () => {
  it.each([
    ['success', 0],
    ['bun', 11],
    ['database', 12],
    ['prefetch', 0],
  ] as const)(
    'handles %s without hiding required failures',
    (failure, code) => {
      if (!setup) throw new Error('Missing migration setup step');
      const script = `
      bun() {
        [[ "$*" == "install --frozen-lockfile" ]] || return 10
        if [[ "$FAIL" == bun ]]; then return 11; fi
      }
      supabase() {
        if [[ "$1" == services ]]; then echo "supabase/supavisor | 2.7.4"; return; fi
        [[ "$1" == start ]] || return 10
        if [[ "$FAIL" == database ]]; then return 12; fi
      }
      xargs() {
        cat >/dev/null
        if [[ "$FAIL" == prefetch ]]; then return 13; fi
      }
      ${setup}
    `;
      const result = spawnSync('bash', ['-eo', 'pipefail', '-c', script], {
        env: { ...process.env, FAIL: failure },
      });
      expect(result.status, result.stderr.toString()).toBe(code);
    }
  );
});
