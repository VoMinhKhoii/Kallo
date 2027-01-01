# Kallo Filled

One private package for Kallo's React and Flutter apps. Both targets use the same 1,879 drawings on Lucide's 24-unit grid. Import by name so the compiler can discard unused glyphs.

## React

The root Bun workspace installs `@kallo/icons`. The entry point exports React 19 components as TypeScript source. Use it in Kallo’s Next.js app or a bundler that compiles TSX.

```tsx
import { HouseFilled } from '@kallo/icons';
import { House } from 'lucide-react';

export function HomeGlyph({ current }: { current: boolean }) {
  const Glyph = current ? HouseFilled : House;
  return <Glyph size={24} aria-hidden="true" />;
}
```

## Flutter

The app's `pubspec.yaml` depends on `kallo_icons` by path. The package declares the font asset. Flutter picks it up on `flutter pub get`. After adding the package to a running app, restart it to refresh the asset manifest.

```dart
import 'package:flutter/widgets.dart';
import 'package:kallo_icons/kallo_icons.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

Widget homeGlyph(bool current) =>
    Icon(current ? FilledIcons.house : LucideIcons.house300, size: 24);
```

Use the named `IconData` constants. Code points are internal and can change on regeneration. Keep the accessible label and selected state on the parent control.

## Artwork and licenses

The [authoring guide](../../docs/FILLED_ICONS.md) covers the offline gallery, alias lookup, review notes, tests and regeneration. The web glyphs, Dart constants and font are generated together. Change drawings in [the icon registry](../../scripts/assets/filled-icons/art/art.mjs).

The [license file](LICENSE) carries the repository license and the original Lucide and Feather notices. These independent companion drawings use the installed open-source Lucide package.
