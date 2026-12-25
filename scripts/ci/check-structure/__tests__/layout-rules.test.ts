import { describe, expect, it } from 'vitest';

import {
  clashingFiles,
  holdsDart,
  isDartBarrel,
  isLooseFileFolder,
  isMisplacedTest,
  testLayerFolders,
} from '../layout-rules.mjs';

describe('clashingFiles', () => {
  it('finds a file named like a folder beside it', () => {
    expect(
      clashingFiles({
        files: ['meals.ts', 'card.tsx', 'notes.md', 'solo.ts'],
        folders: ['meals', 'card', 'notes'],
      })
    ).toEqual(['meals.ts', 'card.tsx']);
  });

  it('ignores a hidden folder or node_modules', () => {
    expect(
      clashingFiles({
        files: ['.cache.ts', 'node_modules.ts'],
        folders: ['.cache', 'node_modules'],
      })
    ).toEqual([]);
  });
});

describe('isMisplacedTest', () => {
  it('wants a __tests__ folder, and none with a leading dot above it', () => {
    expect(isMisplacedTest('app/__tests__/well-known/a.test.ts')).toBe(false);
    expect(isMisplacedTest('lib/meals/a.test.ts')).toBe(true);
    expect(isMisplacedTest('app/.well-known/__tests__/a.test.ts')).toBe(true);
  });
});

describe('isDartBarrel', () => {
  it('is a file made only of exports', () => {
    expect(isDartBarrel("export 'a.dart';\nexport 'b.dart' show B;\n")).toBe(
      true
    );
  });

  it('reads an export wrapped over two lines, double quotes and a library line', () => {
    expect(
      isDartBarrel(
        'library;\n\nexport \'a.dart\'\n    show A, B;\nexport "b.dart";\n'
      )
    ).toBe(true);
  });

  it('reads past a comment after an export', () => {
    expect(
      isDartBarrel(
        "export 'a.dart'; // ignore: directives_ordering\nexport 'b.dart';\n"
      )
    ).toBe(true);
  });

  it('is not a module that also declares something, or an empty file', () => {
    expect(isDartBarrel("export 'a.dart';\nclass Toast {}\n")).toBe(false);
    expect(isDartBarrel('\n')).toBe(false);
  });
});

describe('holdsDart', () => {
  it('is a folder with a Dart file, whatever else sits beside it', () => {
    expect(holdsDart({ files: ['units.dart', '.DS_Store'] })).toBe(true);
    expect(holdsDart({ files: ['.DS_Store', 'notes.md'] })).toBe(false);
    expect(holdsDart({ files: [] })).toBe(false);
  });
});

describe('isLooseFileFolder', () => {
  it('is a feature root or the shared widgets root', () => {
    expect(isLooseFileFolder('apps/mobile-flutter/lib/features/logging')).toBe(
      true
    );
    expect(isLooseFileFolder('apps/mobile-flutter/lib/shared/widgets')).toBe(
      true
    );
  });

  it('is not a sub-concern folder', () => {
    expect(
      isLooseFileFolder('apps/mobile-flutter/lib/features/logging/logic')
    ).toBe(false);
    expect(
      isLooseFileFolder('apps/mobile-flutter/lib/shared/widgets/toast')
    ).toBe(false);
  });
});

describe('testLayerFolders', () => {
  it('names the layer folders in a feature test folder', () => {
    expect(
      testLayerFolders({
        dir: 'apps/mobile-flutter/test/features/nutrition',
        folders: ['logic', 'charts', 'widgets'],
      })
    ).toEqual([
      'apps/mobile-flutter/test/features/nutrition/logic',
      'apps/mobile-flutter/test/features/nutrition/widgets',
    ]);
  });
});
