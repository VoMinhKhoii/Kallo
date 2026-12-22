import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const workflow = readFileSync('.github/workflows/claude-review.yml', 'utf8');
const receiptStep = workflow
  .split('      - name: Post receipt\n')[1]
  ?.match(/run: \|\n((?: {10}.*\n|\n)+)/)?.[1];

interface ReviewRun {
  outcome?: string;
  result: string;
  inlineTags?: string;
}

function postReceipt({
  outcome = 'success',
  result,
  inlineTags = '',
}: ReviewRun) {
  if (!receiptStep) throw new Error('Missing the Post receipt step');
  const dir = mkdtempSync(join(tmpdir(), 'claude-review-receipt-'));
  const script = `
    gh() {
      case "$*" in
        "pr comment"*) cp "\${@: -1}" posted ;;
        *"/comments --paginate"*) printf '%s' "$INLINE_TAGS" ;;
        *"/reviews --paginate"*) echo 41 ;;
        *"/dismissals"*) echo dismissed >> calls ;;
        *"/reviews"*) for a in "$@"; do case $a in event=*) echo "$a" >> calls ;; esac; done ;;
      esac
    }
    ${receiptStep}
  `;
  try {
    const run = spawnSync('bash', ['-eo', 'pipefail', '-c', script], {
      cwd: dir,
      env: {
        ...process.env,
        REPO: 'kallo/kallo',
        PR: '7',
        SHA: 'a'.repeat(40),
        STARTED: '2026-12-21T00:00:00Z',
        RUN_URL: 'https://example.test/run',
        OUTCOME: outcome,
        RESULT: result,
        INLINE_TAGS: inlineTags,
      },
    });
    expect(run.status, run.stderr.toString()).toBe(0);
    const read = (name: string) => {
      try {
        return readFileSync(join(dir, name), 'utf8');
      } catch {
        return '';
      }
    };
    return { receipt: read('posted'), calls: read('calls') };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('Claude review receipt', () => {
  it('approves a review that read the whole change and found nothing', () => {
    const { receipt, calls } = postReceipt({
      result: '{"posted":0,"problems":[]}',
    });

    expect(receipt).toContain('Claude Review: No major issues found');
    expect(calls).toBe('event=APPROVE\n');
  });

  it('does not call a review clean when Claude could not read the whole change', () => {
    const { receipt, calls } = postReceipt({
      result: JSON.stringify({
        posted: 0,
        problems: ['gh pr diff 7 failed: HTTP 406,\nmore than 300 files'],
      }),
    });

    expect(receipt).toContain('Claude Review: incomplete, 0 findings');
    expect(receipt).toContain(
      '- gh pr diff 7 failed: HTTP 406, more than 300 files'
    );
    expect(receipt).not.toContain('No major issues found');
    expect(calls).toBe('dismissed\nevent=COMMENT\n');
  });

  it('keeps the findings of an incomplete review and still blocks on a P1', () => {
    const { receipt, calls } = postReceipt({
      result: '{"posted":2,"problems":["apps/mobile-flutter was not read"]}',
      inlineTags: '[P1]\n[P3]\n',
    });

    expect(receipt).toContain('Claude Review: incomplete, 2 findings (inline)');
    expect(calls).toBe('event=REQUEST_CHANGES\n');
  });

  it('says how many problems it left out of a long list', () => {
    const problems = Array.from({ length: 12 }, (_, i) => `problem ${i + 1}`);
    const { receipt } = postReceipt({
      result: JSON.stringify({ posted: 0, problems }),
    });

    expect(receipt).toContain('- problem 10\n- and 2 more\n');
    expect(receipt).not.toContain('problem 11');
  });

  it('reports a run that returned no result as failed', () => {
    const { receipt, calls } = postReceipt({ outcome: 'failure', result: '' });

    expect(receipt).toContain('Claude Review: failed (failure)');
    expect(calls).toBe('');
  });

  it('reports a result without a list of problems as failed', () => {
    const { receipt, calls } = postReceipt({ result: '{"posted":0}' });

    expect(receipt).toContain('Claude Review: failed (no result returned)');
    expect(calls).toBe('');
  });

  it('asks Claude for the problems it met', () => {
    const schema = workflow.match(/--json-schema '(.+)'/)?.[1];

    expect(JSON.parse(schema ?? '{}').required).toEqual(['posted', 'problems']);
  });
});
