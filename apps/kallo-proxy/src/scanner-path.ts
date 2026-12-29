const reservedNamespace = /^\/(?:api|_next|data|\.well-known)(?:\/|$)/;
const hiddenFile = /\/(?:\.env(?:\.|\/|$)|\.(?:git|svn|hg|ds_store)(?:\/|$))/;
const credentials =
  /\/(?:credentials\.|(?:config|secrets|private|internal)\/credentials)/;
const wordpress = /^\/(?:(?:en|vi)\/)?wp-(?:admin|login|content|includes)/;

export function isScannerPath(normalizedPath: string): boolean {
  if (reservedNamespace.test(normalizedPath)) return false;
  return (
    hiddenFile.test(normalizedPath) ||
    credentials.test(normalizedPath) ||
    /\.php(?:\/|$)/.test(normalizedPath) ||
    wordpress.test(normalizedPath)
  );
}
