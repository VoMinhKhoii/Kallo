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

  it('keeps what people type', () => {
    const typed = 'phở bò 🍜 ❤️ 👨‍👩‍👧 می‌خواهم ข้าวผัด';
    expect(stripInvisible(typed)).toBe(typed);
  });
});
