#!/usr/bin/env node
import { readFileSync } from 'node:fs';

const DEV_PROJECT_REF = 'jqgmcnlfxzzhrvrzpoye';
const command = process.argv[2] ?? 'this command';
const devAllowed = process.argv.includes('--dev-ok');
const fromAgent =
  process.env.CLAUDECODE === '1' || process.env.KALLO_AGENT === '1';

function linkedProjectRef() {
  try {
    return readFileSync('supabase/.temp/project-ref', 'utf8').trim();
  } catch {
    return null;
  }
}

if (fromAgent) {
  const linkedRef = linkedProjectRef();
  if (devAllowed && linkedRef === DEV_PROJECT_REF) {
    process.exit(0);
  }
  const reason = devAllowed
    ? `An agent may run it only against the dev project (${DEV_PROJECT_REF}); this checkout is linked to ${linkedRef ?? 'no project'}.`
    : 'It changes the remote database, so only the owner runs it, from their own terminal.';
  console.error(
    `\`bun ${command}\` refused. ${reason} Prepare the migration and stop there.`
  );
  process.exit(1);
}
