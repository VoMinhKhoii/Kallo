# Kallo Filled

Kallo Filled pairs each open-source Lucide outline with a monochrome filled drawing on the same 24 × 24 grid. Use the companions when a control needs a filled state. Existing screens, including the bottom bar, keep their current icons.

## Browse and export

From the repo root after `bun install --frozen-lockfile`, run

```sh
bun scripts/assets/filled-icons/filled-icons.mjs --gallery --inventory --svg
```

Open `.cache/filled-icons/Kallo-Filled.html` directly. It contains the artwork, fonts, notices and controls. It works offline without a server. The first four entries are House, Pencil Line, Apple and Users. Press `/` to search a slug, an alias such as `home`, a React export such as `PencilLineFilled` or a Flutter reference such as `LucideIcons.home300`. Select an icon to copy a usage example with its import or to save its SVG.

Compare at 14, 18, 20 and 24 px, then enlarge to check corners and gaps. The web setting draws Kallo's fixed 1.25 px outline. Flutter previews a 1.5-unit outline on a 24-unit grid. Lucide uses its default 2-unit outline. The latter two scale with the icon. The gallery draws all three from the pinned React geometry. Small differences from an installed Flutter font are possible.

| Output under `.cache/filled-icons/` | Contents |
|---|---|
| `Kallo-Filled.html` | Searchable comparison with light and dark backgrounds and a custom tint |
| `inventory.json` | One row per canonical name with aliases, export names, design method, app usage and any small-size review note |
| `svg/<name>.svg` | One portable SVG per canonical name with embedded notices |
| `LUCIDE-LICENSE` | Full upstream license, including Feather |
| `flutter-map.json` | Optional mapping from the installed Flutter package, generated with `--flutter-map` |

The committed React and Flutter sources are enough for ordinary use. `--gallery` and `--svg` work from these sources without the Flutter SDK. Inline an exported SVG to inherit `currentColor` on the web. When a file is loaded as an image its color comes from the SVG document itself.

## React

```tsx
import { House } from 'lucide-react';
import { HouseFilled } from '@/components/shared/filled-icons/filled-icons';

export function HomeGlyph({ selected }: { selected: boolean }) {
  return selected ? <HouseFilled size={24} /> : <House size={24} />;
}
```

Use named imports from [the public module](../components/shared/filled-icons/filled-icons.ts) so a bundler can drop unused paths. The names follow Lucide's canonical component names with `Filled` appended. `FilledIconProps` supports `size`, `className`, `color`, `ref` and SVG accessibility attributes. The default is 24 px in `currentColor`. Supply `aria-label`, `aria-labelledby` or `title` for a meaningful standalone image. An icon next to a visible label is decorative by default. Put the accessible name and selection state on the control that owns the action.

## Flutter

```dart
import 'package:kallo_mobile/shared/widgets/icons/filled_icon.dart';

const home = FilledIcon(FilledIcons.house);
const edit = FilledIcon(FilledIcons.pencilLine, size: 20);
```

[FilledIcon](../apps/mobile-flutter/lib/shared/widgets/icons/filled_icon.dart) uses the existing `TintedSvg` renderer, `KalloIcons.primary` and `KalloColors.text`. Set `color` or `size` as needed. Provide `semanticsLabel` for a standalone image. Keep the selected and idle glyphs the same optical size. Call `FilledIcons.heart.precache()` before a latency-sensitive first swap to warm the existing SVG cache.

Dart names use the canonical React name with its first letter lowercased. `import` is exposed as `FilledIcons.importIcon`. From `apps/mobile-flutter` run `flutter pub get --enforce-lockfile`, then run the generator with `--flutter-map` from the repo root for an exact name lookup. All 1,956 base names in `lucide_icons_flutter` 3.1.14+2 resolve to 1,710 canonical drawings. Of those base names, 261 differ from the matching Dart member. Weight and `Dir` suffixes resolve to the same design. The filled widget has a single weight and does not automatically mirror the glyph. The Flutter font supplies names for this lookup only.

## Coverage and optical review

The lockfile resolves `lucide-react` to 1.56.0. There are **1,879 canonical modules** and **264 aliases**. Each module has a React component, a Dart constant and an SVG. Aliases resolve to the canonical artwork. Some symbols need more space to read clearly.

| Design method | Icons | Example and treatment |
|---|---:|---|
| Layered | 726 | Calendar Clock separates the foreground clock from its calendar with transparent space. |
| Cutout | 580 | Camera cuts a ring into the body and keeps the center opaque. |
| Expanded stroke | 368 | Open marks such as Check and Chevron Right become solid paths with rounded ends. Their open centers stay clear. |
| Redrawn | 113 | House opens the doorway through the baseline. Users separates the heads and shoulders. Pencil Line keeps the cap and line distinct. |
| Silhouette | 92 | Heart keeps its outer contour with a small optical adjustment. |

At introduction the app scan found 94 web and 72 Flutter icons, 115 distinct. **In Kallo** recomputes that set from named app imports and static Flutter references, including the existing heart and bell wrappers. Tests, prose and dynamic names are outside this scan.

**Review** lists 43 drawings to check at small sizes. They include fine lettering on sorting arrows, tightly spaced curves, small key openings, secondary marks such as Brain Cog, crossed-out symbols and detailed hands or animals. Each has a reason in [the review list](../scripts/assets/filled-icons/review.mjs) and the inventory. None were in the initial Kallo set. Inspect these at the intended density and consider a larger size or a visible label.

## Change a drawing

1. Find the name or family in [the design registry](../scripts/assets/filled-icons/art/art.mjs). Start with [the navigation and food drawings](../scripts/assets/filled-icons/art/kallo.mjs) for examples. Change the drawing in `art/`. The generated TypeScript ranges and `filled_icons.g.dart` are replaced on regeneration.
2. Inspect the corresponding `__iconData.node` in the installed `node_modules/lucide-react/dist/esm/icons/<name>.mjs`. The paint function receives its shapes in source order. For a family with one dominant shape, `splitBody` separates the body from smaller details by comparing both dimensions. Use `solid` for a closed body, `stroke` for a widened open mark, `cut` for a transparent detail, `union` to join shapes and `layer` to clear space under a foreground mark. A custom silhouette can also use 24-unit SVG path data. Keep holes transparent on any background.
3. Use Bun and Flutter 3.47.9 on `PATH`, the SDK pinned in Flutter CI. Run `flutter --version` once with a new SDK so the tool cache is initialized. The generator uses its bundled CanvasKit locally to expand strokes and combine paths. The generator adds no CanvasKit runtime dependency. Redraw and verify in separate steps.

```sh
bun scripts/assets/filled-icons/filled-icons.mjs --write --gallery --inventory --svg
bun scripts/assets/filled-icons/filled-icons.mjs --check
bun run test scripts/assets/filled-icons
```

4. From `apps/mobile-flutter` run `flutter analyze` and `flutter test test/shared/widgets/icons`. Inspect the affected family in the gallery at all four application sizes. Update the review notes when a detail still needs a size check.

Every output uses one closed compound path with the even-odd fill rule. Generated web modules group named functions in batches of 28. Dart stores static constants. Regeneration checks the source version, schema, catalog size, design membership, visible contours and bounds. `--check` compares both generated runtimes and the notices byte for byte. Tests also compare the catalog against the public React exports, rasterize every path at 14 and 24 px, inspect representative cutouts, exercise the gallery and check a one-icon browser bundle.

For an upstream upgrade, inspect the changed modules and license before changing the pin and expected counts. Family recipes may depend on the order of individual shapes. Assign new names explicitly, verify any new `-off` geometry, review aliases and remove only obsolete generated modules and SVGs identified by the generator. Refresh the gallery and recheck affected families.

## Provenance and notices

The outlines and starting geometry come from the installed open-source `lucide-react` package. Kallo's fill decisions and redrawn paths are independent. No paid assets were used. This is an unofficial companion library.

Keep the upstream ISC notice, the list of Feather-derived icons and Cole Bemis's MIT notice with copies and distributions. The generator copies the package's full `LICENSE` unchanged beside the [web exports](../components/shared/filled-icons/LUCIDE-LICENSE) and [Flutter exports](../apps/mobile-flutter/lib/shared/widgets/icons/LUCIDE-LICENSE). Include that text in distribution notices when bundling either runtime. The gallery includes the same notices plus the [font license](../scripts/assets/filled-icons/gallery/FONT-LICENSE) for Be Vietnam Pro and Lora. The optional Flutter name map includes that package's MIT notice. The [repository license](../LICENSE) describes Kallo's own source.
