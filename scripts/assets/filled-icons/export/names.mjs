export const normalize = (value) =>
  value.toLowerCase().replaceAll(/[-_\s]/g, '');
export const baseName = (value) =>
  value.replace(/Dir$/i, '').replace(/[1-9]00$/, '');

export function names(icons) {
  const index = new Map();
  for (const { name, aliases } of icons) {
    for (const entry of [name, ...aliases]) {
      const key = normalize(entry);
      if (index.has(key) && index.get(key) !== name)
        throw new Error('Ambiguous icon name ' + entry);
      index.set(key, name);
    }
  }
  return (value) => {
    const key = normalize(
      baseName(value.trim().replace(/^(?:LucideIcons|FilledIcons)\./i, ''))
    );
    return (
      index.get(key) ?? index.get(key.replace(/^lucide|(?:icon|filled)$/g, ''))
    );
  };
}
