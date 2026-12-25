console.error(
  "`bun test` runs Bun's own runner, which collects different files and fails here. Use `bun run test` (Vitest)."
);
process.exit(1);
