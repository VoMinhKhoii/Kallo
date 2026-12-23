import { describe, expect, it } from 'vitest';
import { stripInvisible } from '../strip-invisible';

describe('stripInvisible', () => {
  it.each([
    ['text reversed for the reader', 'ph\u202eở', 'phở'],
    ['zero-width and soft hyphen', 'r\u200bi\u00adce', 'rice'],
    ['tag characters', 'rice\u{e0068}\u{e0069}', 'rice'],
    ['variation selectors used as bytes', 'rice\ufe01\u{e0141}', 'rice'],
  ])('drops %s', (_, typed, kept) => {
    expect(stripInvisible(typed)).toBe(kept);
  });

  it('keeps the flags of England, Scotland and Wales, and nothing hidden after them', () => {
    const flag = (tags: string) =>
      `\u{1f3f4}${[...tags].map((tag) => String.fromCodePoint(0xe0000 + tag.charCodeAt(0))).join('')}\u{e007f}`;
    const flags = ['gbeng', 'gbsct', 'gbwls'].map(flag).join('');
    expect(stripInvisible(`${flags}\u{e0068}\u{e0069} pie`)).toBe(
      `${flags} pie`
    );
    expect(stripInvisible(flag('hi'))).toBe('\u{1f3f4}');
  });

  it('keeps what people type', () => {
    const typed = 'phở bò 🍜 ❤️ 👨‍👩‍👧 می‌خواهم ข้าวผัด';
    expect(stripInvisible(typed)).toBe(typed);
  });
});
