const asRepoPath = (arg) =>
  arg
    .replace(/^(\.\/)+/, '')
    .replace(/\/+$/, '')
    .replace(/^\.$/, '');

export function pathsAfter(args, name) {
  const paths = [];
  let owner = null;
  for (const arg of args) {
    if (arg.startsWith('--')) owner = arg;
    else if (owner === name) paths.push(asRepoPath(arg));
  }
  return paths;
}

export const under = (prefixes) => (file) =>
  prefixes.length === 0 ||
  prefixes.some(
    (prefix) =>
      prefix === '' || file === prefix || file.startsWith(`${prefix}/`)
  );
