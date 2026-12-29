import { describe, expect, it } from 'vitest';
import {
  typedKcals,
  typedWeights,
} from '@/lib/ai/pipeline/grounded/text-checks/typed-amounts';
import { formatTranscript } from '../format';
import groups from './fixtures/meal-dictation.json';

describe('meal dictation formatting', () => {
  it('keeps distinct held-out prompts and equal language groups', () => {
    const all = Object.values(groups).flat();
    expect(new Set(all.map((item) => item.input)).size).toBe(54);
    for (const rows of Object.values(groups)) {
      for (const lang of ['vi', 'en', 'mix']) {
        expect(rows.filter((row) => row.lang === lang)).toHaveLength(6);
      }
    }
  });

  for (const [author, cases] of Object.entries(groups)) {
    it.each(cases)(author + ' preserves $risk', ({ input, mustKeep }) => {
      const formatted = formatTranscript(input.normalize('NFD'));
      for (const phrase of mustKeep) expect(formatted).toContain(phrase);
      expect(formatTranscript(formatted)).toBe(formatted);
      expect(formatted.match(/\d+/g)).toEqual(input.match(/\d+/g));
    });
  }

  it('makes only explicit units available to the usual parser', () => {
    const text = formatTranscript(
      '250 mi-li-lít sữa, 30 gờ ram yến mạch, 300 kilo calo'
    );
    expect(text).toBe('250 ml sữa, 30 g yến mạch, 300 kcal');
    expect(typedWeights(text)?.map((row) => row.grams)).toEqual([250, 30]);
    expect(typedKcals(text).map((row) => row.kcal)).toEqual([300]);
  });

  it.each([
    '1 ký 2',
    'ba chỉ',
    'ba lạng',
    'nửa cân',
    'ba cân',
    '2 for 1',
    '1/2 lb',
    '2 millilitersX',
    '1 kilogram',
    '150 kilo caloriesXYZ',
    '250 ml',
    '2% milk',
  ])('leaves %s intact', (text) => {
    expect(formatTranscript(text)).toBe(text);
  });
});
