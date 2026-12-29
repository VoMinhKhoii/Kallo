const FALSY_VALUES = new Set([
  'false',
  '0',
  'off',
  'no',
  'disabled',
  'disable',
]);
const TRUTHY_VALUES = new Set(['true', '1', 'on', 'yes', 'enabled', 'enable']);

/**
 * Parse a boolean env var. Unset/empty falls back to `defaultValue`.
 * Unrecognized values also fall back to `defaultValue` rather than throwing —
 * an operator typo should not silently flip a subcomponent.
 */
export function readBooleanEnv(
  name: string,
  defaultValue: boolean,
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env
): boolean {
  const raw = env[name];
  if (raw == null) return defaultValue;
  const lower = raw.trim().toLowerCase();
  if (lower === '') return defaultValue;
  if (FALSY_VALUES.has(lower)) return false;
  if (TRUTHY_VALUES.has(lower)) return true;
  return defaultValue;
}
