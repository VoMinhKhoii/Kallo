const MODE_FLAGS = {
  '--list': 'list',
  '--stats': 'stats',
  '--write-baseline': 'write',
  '--same-code': 'same-code',
};

const asRepoPath = (arg) =>
  arg
    .replace(/^(\.\/)+/, '')
    .replace(/\/+$/, '')
    .replace(/^\.$/, '');

export function parseArgs(args) {
  const modes = [];
  const paths = [];
  const accept = [];
  let ref = null;
  let owner = null;
  for (const arg of args) {
    if (arg.startsWith('--')) {
      if (MODE_FLAGS[arg]) modes.push(MODE_FLAGS[arg]);
      else if (arg !== '--accept') return { error: `unknown option ${arg}` };
      owner = arg;
    } else if (owner === '--accept') accept.push(asRepoPath(arg));
    else if (owner === '--list') paths.push(asRepoPath(arg));
    else if (owner === '--same-code' && ref === null) ref = arg;
    else return { error: `unexpected argument ${arg}` };
  }
  if (modes.length > 1) {
    return { error: `pick one of ${Object.keys(MODE_FLAGS).join(', ')}` };
  }
  const mode = modes[0] ?? 'check';
  if (args.includes('--accept') && accept.length === 0) {
    return { error: '--accept needs a path' };
  }
  if (accept.length > 0 && mode !== 'write') {
    return { error: '--accept only works with --write-baseline' };
  }
  return { mode, paths, accept, ref: ref ?? 'origin/main' };
}

export const under = (prefixes) => (file) =>
  prefixes.length === 0 ||
  prefixes.some(
    (prefix) =>
      prefix === '' || file === prefix || file.startsWith(`${prefix}/`)
  );
