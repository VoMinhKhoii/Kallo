import { describe, expect, it } from 'vitest';
import {
  typedKcals,
  typedWeights,
} from '@/lib/ai/pipeline/grounded/text-checks/typed-amounts';
import { formatTranscript } from '../format';

describe('meal dictation formatting', () => {
  it.each([
    ['accents', 'Bò né, dưa leo và bơ đậu phộng'],
    ['amounts', '1,5 bát súp, 3/4 củ khoai và 12 hạt điều'],
    ['negations', 'Bún riêu không mắm, chưa thêm ớt'],
    ['corrections', '4 dumplings, sorry, 3 dumplings'],
    ['exclusions', 'Lentil soup without cream, no croutons'],
    ['mixed language', 'Xôi gấc with 2 sausages, không lấy ruốc'],
  ])('keeps %s exactly as spoken', (_, text) => {
    expect(formatTranscript(text.normalize('NFD'))).toBe(text.normalize('NFC'));
    expect(formatTranscript(text)).toBe(text.normalize('NFC'));
  });

  it('normalizes spacing and combining marks without changing units twice', () => {
    const once = formatTranscript(
      '  Nước ép  60 mi li lít,\n not 90 milliliters,  không đá '.normalize(
        'NFD'
      )
    );
    expect(once).toBe('Nước ép 60 ml, not 90 ml, không đá');
    expect(formatTranscript(once)).toBe(once);
  });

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
