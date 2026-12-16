import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cardDisplayFields } from '../card-display';
import { DISPLAY_NAME_OVERRIDES } from '../display-overrides';

describe('display name overrides', () => {
  it('replace both card names for the row they key, and only that row', () => {
    const input = {
      sourceId: 2,
      namesVi: ['pepsi không caffeine'],
      namePrimary: 'Đồ uống có ga, cola',
      typeEn: 'Beverages',
      food: 'cola, regular',
      cookingMethod: null,
      brand: null,
    };
    expect(cardDisplayFields({ ...input, id: 'usda_14148_raw' })).toMatchObject(
      {
        displayNameVi: 'Nước ngọt cola',
        displayNameEn: 'Regular cola',
      }
    );
    expect(cardDisplayFields({ ...input, id: 'uncarded' })).toMatchObject({
      displayNameVi: null,
      displayNameEn: 'Cola, regular',
    });
  });

  it('uses real card ids and keeps both languages free of blank overrides', () => {
    const ids = new Set(
      readFileSync('data/food-cards/cards.jsonl', 'utf8')
        .trim()
        .split('\n')
        .map((line) => JSON.parse(line).id)
    );
    for (const [id, labels] of Object.entries(DISPLAY_NAME_OVERRIDES)) {
      expect(ids.has(id), id).toBe(true);
      for (const label of Object.values(labels)) {
        expect(label.trim().normalize('NFC'), id).toEqual(label);
        expect(label.length, id).toBeGreaterThan(0);
        expect(label, id).not.toMatch(/, ·|\s{2,}/);
      }
    }
    expect(DISPLAY_NAME_OVERRIDES.usda_5746_cooked.vi).toBe('Ức gà hầm bỏ da');
    expect(DISPLAY_NAME_OVERRIDES.usda_19296_raw.en).toBe('Honey · USDA');
    expect(DISPLAY_NAME_OVERRIDES.usda_9184_raw.en).toBe(
      'Honeydew melon · USDA'
    );
    expect(DISPLAY_NAME_OVERRIDES.usda_5748_cooked.vi).toContain(
      'tẩm nước muối'
    );
  });
});
