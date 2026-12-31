# Kallo Filled

Kallo Filled is a [private shared package](../packages/kallo-icons/README.md) of monochrome companions to the open-source Lucide catalog. One set of 24 × 24 drawings supplies named React components, Flutter `IconData` constants and portable SVGs.

## Where to use the fills

| Surface | Treatment |
|---|---|
| Phone tabs and desktop sidebar | Fill the current destination and keep the other destinations outlined. The phone's full-screen Log route covers the tabs. Flutter selects Pencil Line while Log is open and restores the previous tab on Back. |
| Add menu and sheet | Use the Log tab's outline Pencil Line for Log a meal and the outline Gauge for Log weight. Both are actions. Reserve the filled pencil for the selected Log destination. |
| Daily gauges, nutrition legends, meal summaries and editors | Use the shared Beef, Wheat and Droplet map at the existing data size in each macro's color. Keep the text and values alongside. |
| Settings and feedback | Fill the active page in a split layout, the selected feedback category and the chosen appearance or goal when shown with a glyph. Dragging a segmented control previews the selection. |
| Meal and reply composers | Use the solid Arrow Up and Square shapes for send and stop. |
| Circle | Fill the viewer's heart reaction in the existing danger color, preserving the outline's optical size and button state. |

Keep utility icons and unselected controls on the Lucide outline. Preserve each control's hit area, color and accessible name when switching glyphs. A filled path has its own transparent openings. Applying a blanket SVG fill to an outline closes those openings.

## Browse and export

From the repo root after `bun install --frozen-lockfile`, run

```sh
bun scripts/assets/filled-icons/filled-icons.mjs --gallery --inventory --svg
```

Open `.cache/filled-icons/Kallo-Filled.html` directly. It contains the artwork, fonts, notices and controls. It works offline without a server. The first four entries are House, Pencil Line, Apple and Users. Press `/` to search a slug, an alias such as `home`, a React export such as `PencilLineFilled` or a Flutter reference such as `LucideIcons.home300`. Select an icon to copy a usage example with its import or to save its SVG.

Select a size beneath the drawing to update the grid and the React and Flutter examples together. The samples are actual size. For a closer look, choose 48 px in the toolbar. To open a specific design, append its name to the filename, as in `Kallo-Filled.html#camera-off`. The link also accepts the same aliases and component names as search.

The web setting draws Kallo's fixed 1.25 px outline. Flutter previews a 1.5-unit outline on a 24-unit grid. Lucide uses its default 2-unit outline. The latter two scale with the icon. The gallery draws all three from the pinned React geometry. Small differences from an installed Flutter font are possible.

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
import { HouseFilled } from '@kallo/icons';
import { House } from 'lucide-react';

export function HomeGlyph({ selected }: { selected: boolean }) {
  const Glyph = selected ? HouseFilled : House;
  return <Glyph className="size-icon-touch" aria-hidden="true" />;
}
```

Bun links [the workspace](../packages/kallo-icons/package.json) during the root install. Next.js compiles the TypeScript source. Use named imports so the bundle drops unused paths. The names follow Lucide's canonical component names with `Filled` appended. `FilledIcon` types a component slot. `FilledIconProps` supports `size`, `className`, `color`, `ref` and SVG accessibility attributes. The default is 24 px in `currentColor`. Supply `aria-label`, `aria-labelledby` or `title` for a meaningful standalone image. The component is decorative by default.

## Flutter

```dart
import 'package:flutter/widgets.dart';
import 'package:kallo_icons/kallo_icons.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

Widget homeGlyph(bool selected) =>
    Icon(selected ? FilledIcons.house : LucideIcons.house300, size: 24);
```

From `apps/mobile-flutter` run `flutter pub get --enforce-lockfile`. The [path dependency](../packages/kallo-icons/pubspec.yaml) registers the packaged font. Standard `Icon` and `IconTheme` control size and color. Use `semanticLabel` for an informative standalone glyph. Use the generated constants directly so release builds can subset the font. Their private code points can move with catalog changes. Persist the canonical name when an icon has to be saved.

Dart names use the canonical React name with its first letter lowercased. `import` is exposed as `FilledIcons.importIcon`. Run the generator with `--flutter-map` from the repo root for an exact name lookup. All 1,956 base names in `lucide_icons_flutter` 3.1.14+2 resolve to 1,710 canonical drawings. Of those base names, 261 differ from the matching Dart member. Weight and `Dir` suffixes resolve to the same design. Each filled glyph has a single weight and fixed direction.

## Coverage and optical review

The lockfile resolves `lucide-react` to 1.56.0. There are **1,879 canonical modules** and **264 aliases**. Each module has a React component, a Dart constant and an SVG. Aliases resolve to the canonical artwork. Some symbols need more space to read clearly.

| Design method | Icons | Example and treatment |
|---|---:|---|
| Layered | 721 | Calendar Clock separates the foreground clock from its calendar with transparent space. |
| Cutout | 580 | Camera cuts a ring into the body and keeps the center opaque. |
| Expanded stroke | 368 | Open marks such as Check and Chevron Right become solid paths with rounded ends. Their open centers stay clear. |
| Redrawn | 118 | House opens the doorway through the baseline. Users separates the heads and shoulders. Pencil Line keeps the cap and line distinct. |
| Silhouette | 92 | Heart keeps its outer contour with a small optical adjustment. |

**App icons** scans named imports and static Flutter references in production source, including the Bell wrapper. This checkout uses 93 icons on web, 72 on Flutter and 114 distinct designs. **App fills** narrows that set to imports of the filled package, with 31 on web and 19 on Flutter across 36 distinct designs. The inspector and `webFilled` and `mobileFilled` in `inventory.json` identify each platform. This is a source inventory. Tests, prose, dynamic lookups and how often a glyph appears on screen are outside its scope.

**Review** collects 43 drawings with [size guidance](../scripts/assets/filled-icons/review.mjs). For instance, the keyholes and sort characters stay open at 14 px, while the fingers in gestures read best at 20 px. The inventory includes the same guidance. Check the target display density and keep a visible label when the distinction matters.

Most crossed-out icons use the base drawing and a diagonal stroke with a transparent gap. [Five custom drawings](../scripts/assets/filled-icons/art/crossed-out.mjs) preserve features that the diagonal would otherwise erase, including the center of Radio Off and the lens of Camera Off. Register specific drawings before the default `-off` loop.

## Change a drawing

1. Find the name or family in [the design registry](../scripts/assets/filled-icons/art/art.mjs). Start with [the navigation and food drawings](../scripts/assets/filled-icons/art/kallo.mjs) for examples. Change the drawing in `art/`. Regenerating the package rewrites the [React modules](../packages/kallo-icons/react/filled-icons.ts), [Dart constants](../packages/kallo-icons/lib/kallo_icons.dart) and [TrueType font](../packages/kallo-icons/assets/KalloFilled.ttf).
2. Inspect the corresponding `__iconData.node` in the installed `node_modules/lucide-react/dist/esm/icons/<name>.mjs`. The paint function receives its shapes in source order. For a family with one dominant shape, `splitBody` separates the body from smaller details by comparing both dimensions. Use `solid` for a closed body, `stroke` for a widened open mark, `cut` for a transparent detail, `union` to join shapes and `layer` to clear space under a foreground mark. A custom silhouette can also use 24-unit SVG path data. Keep holes transparent on any background.
3. To redraw the artwork, use the repository's Bun version, Flutter 3.47.9 on `PATH` and Python 3 with `fonttools==4.53.1`. Only `--write` and `--check` require the drawing toolchain. The other export commands read the committed sources. The optional `--flutter-map` reads the local Flutter app's package resolution.

```sh
python3 -m venv .cache/filled-icons/venv
source .cache/filled-icons/venv/bin/activate
python3 -m pip install fonttools==4.53.1
flutter --version
bun scripts/assets/filled-icons/filled-icons.mjs --write --gallery --inventory --svg
bun scripts/assets/filled-icons/filled-icons.mjs --check
bun test --isolate scripts/assets/filled-icons
```

4. From `apps/mobile-flutter` run `flutter analyze` and `flutter test test/shared/widgets/icons`. Inspect the affected family in the gallery at all four application sizes. Update the review notes when a detail still needs a size check.

Flutter's bundled CanvasKit expands and combines the source curves locally. Each web glyph uses a closed compound path with even-odd fill. The [font generator](../scripts/assets/filled-icons/export/build_font.py) uses 100 font units per grid unit, converts cubic curves to quadratics and reverses nested contours to preserve the same openings under TrueType winding. Its containment probe sits one eighth of a font unit off the vertex grid. A ray through a shared vertex can otherwise close the plus sign in Diamond Plus or Ticket Plus.

`--check` rebuilds both targets and compares source, font bytes and notices. The ordinary tests also check the embedded artwork fingerprint, checksum, glyph offsets, advances, private code range, React output, SVG pixels and bundle pruning. Flutter tests load the packaged font and sample ink and openings, including the navigation glyphs and both plus signs.

Use the app’s `loadIconFonts()` for Flutter screenshot tests. It loads Kallo Filled and the 300 and 400 Lucide weights. On Linux, compare the Vietnamese Feedback and Goal & pace screens when changing the feedback selector or macro icons. Check the icon area and the surrounding text before updating an expected image.

For an upstream upgrade, inspect the changed modules and license before changing the pin and expected counts. Family recipes may depend on the order of individual shapes. Assign new names explicitly, verify any new `-off` geometry, review aliases and remove only obsolete generated modules and SVGs identified by the generator. Refresh the gallery and recheck affected families.

## Provenance and notices

The outlines and starting geometry come from the installed open-source `lucide-react` package. Kallo's fill decisions and redrawn paths are independent. No paid assets were used. This is an unofficial companion library.

Keep the complete upstream license with copies and distributions, including the ISC notice, the Feather-derived icon list and Cole Bemis's MIT notice. The [package license](../packages/kallo-icons/LICENSE) includes Kallo's terms and a verbatim copy of the installed Lucide license. The same notices ship at [`/licenses/kallo-icons.txt`](../public/licenses/kallo-icons.txt) on the web and in the generated font. The standalone SVG metadata, export directory and gallery preserve the upstream notice. The gallery also includes the bundled text fonts' SIL Open Font License.
