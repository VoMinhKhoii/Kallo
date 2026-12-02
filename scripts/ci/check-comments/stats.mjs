const LANGUAGE_BY_EXTENSION = [
  [/\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/, 'TypeScript / JavaScript'],
  [/\.dart$/, 'Dart'],
  [/\.sql$/, 'SQL'],
  [/\.(swift|kts?)$/, 'Swift / Kotlin'],
  [/\.css$/, 'CSS'],
];

const languageOf = (file) =>
  LANGUAGE_BY_EXTENSION.find(([pattern]) => pattern.test(file))?.[1] ?? 'other';

const areaOf = (file) => {
  const parts = file.split('/');
  const depth = parts[0] === 'apps' ? 3 : 2;
  return parts.slice(0, Math.min(depth, parts.length - 1)).join('/') || '.';
};

export function removableLines(comments) {
  const lines = new Set();
  for (const { line, endLine, ownLine } of comments) {
    for (let at = ownLine ? line : line + 1; at <= endLine; at++) {
      lines.add(at);
    }
  }
  return lines.size;
}

function tally(scanned, keyOf) {
  const rows = new Map();
  for (const [file, { comments, lines }] of scanned) {
    const key = keyOf(file);
    const row = rows.get(key) ?? {
      files: 0,
      comments: 0,
      lines: 0,
      removable: 0,
    };
    row.files++;
    row.comments += comments.length;
    row.lines += lines;
    row.removable += removableLines(comments);
    rows.set(key, row);
  }
  return [...rows].sort(([, a], [, b]) => b.lines - a.lines);
}

function printTable(title, rows, limit = rows.length) {
  console.log(`\n${title}`);
  console.log(
    `${'files'.padStart(6)} ${'comments'.padStart(9)} ${'lines'.padStart(7)} ${'removable'.padStart(10)}  name`
  );
  for (const [name, row] of rows.slice(0, limit)) {
    console.log(
      `${String(row.files).padStart(6)} ${String(row.comments).padStart(9)} ${String(row.lines).padStart(7)} ${String(row.removable).padStart(10)}  ${name}`
    );
  }
}

export function printStats(scanned) {
  printTable(
    'Total',
    tally(scanned, () => 'all checked files')
  );
  printTable('By language', tally(scanned, languageOf));
  printTable('By area (top 30)', tally(scanned, areaOf), 30);
}
