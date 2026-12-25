import { describe, expect, it } from 'vitest';

import { evidencePath, imageMarkdown } from '../../evidence/publish.mjs';
import { lastScreenChange, screenFiles, warningFor } from '../pr-images.mjs';

const UPLOAD = '2f99117ee746d8220944e351ed08e5ed58928193';
const image = (commit: string) =>
  imageMarkdown('o/r', UPLOAD, evidencePath('feat/x', commit, 'a.png'));
const screens = ['components/groups/circle-meal-bar.tsx'];

describe('screenFiles', () => {
  it('keeps what a person sees and drops tests and logic', () => {
    expect(
      screenFiles([
        'components/groups/circle-meal-bar.tsx',
        'app/globals.css',
        'apps/mobile-flutter/lib/features/auth/widgets/auth_submit_button.dart',
        'apps/mobile-flutter/lib/shell/nav/pill_nav.dart',
        'messages/en/landing.json',
        'apps/mobile-flutter/ios/TodayWidget/TodayWidgetView.swift',
        'components/groups/__tests__/circle-meal-bar.test.tsx',
        'apps/mobile-flutter/lib/features/logging/logic/logging_spacing.dart',
        'apps/mobile-flutter/pubspec.yaml',
        'lib/seo/site.ts',
      ])
    ).toEqual([
      'components/groups/circle-meal-bar.tsx',
      'app/globals.css',
      'apps/mobile-flutter/lib/features/auth/widgets/auth_submit_button.dart',
      'apps/mobile-flutter/lib/shell/nav/pill_nav.dart',
      'messages/en/landing.json',
      'apps/mobile-flutter/ios/TodayWidget/TodayWidgetView.swift',
    ]);
  });
});

describe('lastScreenChange', () => {
  it('finds the newest commit that touched a screen, even one later undone', () => {
    const log = [
      'commit ccc',
      '',
      'lib/seo/site.ts',
      'commit bbb',
      '',
      'app/globals.css',
      'commit aaa',
      '',
      'app/globals.css',
      'components/groups/circle-meal-bar.tsx',
    ].join('\n');
    expect(lastScreenChange(log)).toBe('bbb');
  });
});

describe('warningFor', () => {
  const never = () => false;

  it('says nothing when no screen changed', () => {
    expect(
      warningFor({ screens: [], body: '', showsLastChange: never })
    ).toBeNull();
  });

  it('warns about a screen change with no screenshot', () => {
    expect(
      warningFor({ screens, body: 'Tests pass.', showsLastChange: never })
    ).toContain('no screenshot');
  });

  it('warns when every screenshot predates the last screen change', () => {
    expect(
      warningFor({ screens, body: image('358ec02'), showsLastChange: never })
    ).toContain('358ec02');
  });

  it('accepts one screenshot of the last screen change', () => {
    expect(
      warningFor({
        screens,
        body: `${image('358ec02')} ${image('7427440')}`,
        showsLastChange: (commit: string) => commit === '7427440',
      })
    ).toBeNull();
  });

  it('accepts a reason, and only one that is given', () => {
    const check = (body: string) =>
      warningFor({ screens, body, showsLastChange: never });
    expect(check('- No screenshots: only a prop was renamed.')).toBeNull();
    expect(check('No screenshots:')).not.toBeNull();
  });
});
