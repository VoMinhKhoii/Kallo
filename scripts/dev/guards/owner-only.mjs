#!/usr/bin/env node
const command = process.argv[2] ?? 'this command';
const fromAgent =
  process.env.CLAUDECODE === '1' || process.env.KALLO_AGENT === '1';

if (fromAgent) {
  console.error(
    `\`bun ${command}\` changes the remote database, so only the owner runs it, from their own terminal. Prepare the migration and stop there.`
  );
  process.exit(1);
}
