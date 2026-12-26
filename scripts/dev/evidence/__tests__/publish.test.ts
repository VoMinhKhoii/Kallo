import { describe, expect, it } from 'vitest';
import {
  capturedCommits,
  evidencePath,
  imageMarkdown,
  imagesIn,
} from '../publish.mjs';

describe('evidencePath', () => {
  it('groups uploads by branch and short commit', () => {
    expect(
      evidencePath('feat/x', 'abcdef1234567', '/tmp/out/en-logging-phone.png')
    ).toBe('feat/x/abcdef1/en-logging-phone.png');
  });
});

describe('imageMarkdown', () => {
  it('pins the image to the upload commit', () => {
    expect(imageMarkdown('o/r', 'c0ffee', 'feat/x/abcdef1/a.png')).toBe(
      '![a.png](https://github.com/o/r/blob/c0ffee/feat/x/abcdef1/a.png?raw=true)'
    );
  });
});

describe('capturedCommits', () => {
  const upload = '2f99117ee746d8220944e351ed08e5ed58928193';

  it('reads back the commit each published image shows', () => {
    const path = evidencePath('feat/x', '358ec0212345', 'a.png');
    const html = `<img src="https://github.com/o/r/blob/${upload}/t3/y/7427440/b.JPG?raw=true">`;
    expect(
      capturedCommits(`${imageMarkdown('o/r', upload, path)}\n${html}`)
    ).toEqual(['358ec02', '7427440']);
  });

  it('ignores a link to a file that is no image', () => {
    expect(
      capturedCommits(`https://github.com/o/r/blob/${upload}/docs/1234567/x.md`)
    ).toEqual([]);
  });
});

describe('imagesIn', () => {
  it('expands folders and keeps only images', () => {
    const dirs: Record<string, string[]> = {
      out: ['a.png', 'report.md', 'b.JPG', 'report.json'],
    };
    const files = imagesIn(
      ['out', 'shot.webp', 'notes.txt'],
      (dir: string) => dirs[dir] ?? [],
      (path: string) => path in dirs
    );
    expect(files).toEqual(['out/a.png', 'out/b.JPG', 'shot.webp']);
  });
});
