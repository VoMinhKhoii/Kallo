import type { ReactNode } from 'react';

// Root layout for `/` alone. Next 16.4 refuses a page that no root layout
// covers, and `/` sits outside `[locale]`. The page only redirects to a
// locale (and proxy.ts usually redirects before it runs), so this layout
// never paints anything; it exists to satisfy the build.
export default function RootRedirectLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
