#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const DEV_PROJECT_REF = 'jqgmcnlfxzzhrvrzpoye';
const PUSH_COMMAND_LENGTH = 3;
const AGENT_PUSH_FLAGS = new Set(['--dry-run', '--include-all', '--yes']);
const args = process.argv.slice(2);
const split = args.indexOf('--');
const guardArgs = split === -1 ? args : args.slice(0, split);
const commandToRun = split === -1 ? [] : args.slice(split + 1);
const command = guardArgs[0] ?? 'this command';
const devAllowed = guardArgs.includes('--dev-ok');
const fromAgent =
  process.env.CLAUDECODE === '1' || process.env.KALLO_AGENT === '1';

function linkedProjectRef() {
  try {
    return readFileSync('supabase/.temp/project-ref', 'utf8').trim();
  } catch {
    return null;
  }
}

function refusal() {
  if (!devAllowed) {
    return 'It changes the remote database, so only the owner runs it, from their own terminal.';
  }
  const extraArgs = commandToRun.slice(PUSH_COMMAND_LENGTH);
  const blocked = extraArgs.filter((arg) => !AGENT_PUSH_FLAGS.has(arg));
  if (blocked.length > 0 || process.env.SUPABASE_WORKDIR) {
    return `An agent may add only ${[...AGENT_PUSH_FLAGS].join(', ')}, and may not set SUPABASE_WORKDIR; got ${blocked.join(' ') || 'SUPABASE_WORKDIR'}.`;
  }
  const linkedRef = linkedProjectRef();
  if (linkedRef !== DEV_PROJECT_REF) {
    return `An agent may run it only against the dev project (${DEV_PROJECT_REF}); this checkout is linked to ${linkedRef ?? 'no project'}.`;
  }
  return null;
}

if (fromAgent) {
  const reason = refusal();
  if (reason) {
    console.error(
      `\`bun ${command}\` refused. ${reason} Prepare the migration and stop there.`
    );
    process.exit(1);
  }
}

if (commandToRun.length > 0) {
  const [bin, ...rest] = commandToRun;
  const result = spawnSync(bin, rest, { stdio: 'inherit' });
  process.exit(result.status ?? 1);
}
