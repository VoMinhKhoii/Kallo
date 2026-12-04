import { describe, expect, it } from 'vitest';

import {
  clashingFiles,
  isDartBarrel,
  isEmpty,
  isLooseFileFolder,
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

describe('isEmpty', () => {
  it('is a folder with no file and no subfolder', () => {
    expect(isEmpty({ files: [], folders: [] })).toBe(true);
    expect(isEmpty({ files: [], folders: ['tables'] })).toBe(false);
    expect(isEmpty({ files: ['notes.md'], folders: [] })).toBe(false);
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
