import { describe, expect, it } from 'vitest';
import { toProviderJsonSchema } from '@/lib/ai/prompts/schema';
import { toClaudeSchema } from '@/lib/ai/provider/claude/schema';
import type { NutritionLabelOcrError } from '@/lib/domain/nutrition/ocr/error';
import type { ParsedNutritionLabel } from '@/lib/domain/nutrition/ocr/schema';
import { normalizeNutritionPhoto } from '../normalization';
import { type RawNutritionPhoto, rawNutritionPhotoSchema } from '../raw-schema';

type Entry = RawNutritionPhoto['values'][number];

function photo(overrides: Partial<RawNutritionPhoto> = {}): RawNutritionPhoto {
  return {
    photoKind: 'nutrition_table',
    productName: 'Oat drink',
    evidence: 'Nutrition information per 100 ml',
    confidence: 'high',
    basis: 'per_100ml',
    servingSizeValue: '',
    servingSizeUnit: '',
    servingSizeDescription: '',
    servingsPerContainer: '',
    netContentValue: '',
    netContentUnit: '',
    values: [],
    estimate: {
      basis: 'none',
      calories: 0,
      proteinGrams: 0,
      carbsGrams: 0,
      fatGrams: 0,
    },
    ...overrides,
  };
}

function entries(
  column: Entry['column'],
  rows: Array<[Entry['nutrient'], string, string]>
): Entry[] {
  return rows.map(([nutrient, value, unit]) => ({
    column,
    nutrient,
    value,
    unit,
  }));
}

function core(label: ParsedNutritionLabel) {
  const column =
    'per100ml' in label
      ? label.per100ml
      : 'per100g' in label
        ? label.per100g
        : 'perServing' in label
          ? label.perServing
          : label.perContainer;
  return {
    calories: column.calories,
    proteinGrams: column.proteinGrams,
    carbsGrams: column.carbsGrams,
    fatGrams: column.fatGrams,
  };
}

const read = (raw: RawNutritionPhoto, allowEstimate = true) =>
  normalizeNutritionPhoto(raw, { allowEstimate });

const noLabel = expect.objectContaining({
  code: 'no_label_detected',
} satisfies Partial<NutritionLabelOcrError>);

describe('normalizeNutritionPhoto', () => {
  it('keeps the schema within Claude structured-output limits', () => {
    const schema = toClaudeSchema(
      toProviderJsonSchema(rawNutritionPhotoSchema, { mode: 'slim' })
    ) as Record<string, unknown>;

    expect(schema.type).toBe('object');
    expect(JSON.stringify(schema)).not.toContain('"null"');
  });

  it('reads a nutrition table as the label', () => {
    const label = read(
      photo({
        values: entries('per_100', [
          ['calories', '46', 'kcal'],
          ['proteinGrams', '1,0', 'g'],
          ['carbsGrams', '6,7', 'g'],
          ['fatGrams', '1,5', 'g'],
        ]),
      })
    );

    expect(label.origin).toBe('label');
    expect(label.basis).toBe('per_100ml');
    expect(core(label)).toEqual({
      calories: 46,
      proteinGrams: 1,
      carbsGrams: 6.7,
      fatGrams: 1.5,
    });
  });

  it('reads "<0.5" as 0.5 instead of dropping it', () => {
    const label = read(
      photo({
        values: entries('per_100', [
          ['calories', '269', 'kcal'],
          ['proteinGrams', '<0.5', 'g'],
          ['carbsGrams', '67', 'g'],
          ['fatGrams', '< 0,5', 'g'],
        ]),
      })
    );

    expect(core(label)).toMatchObject({ proteinGrams: 0.5, fatGrams: 0.5 });
  });

  it.each([
    ['Russian', 'ккал', 'г'],
    ['Thai', 'กิโลแคลอรี', 'ก.'],
    ['Chinese', '千卡', '克'],
    ['Arabic', 'سعرة حرارية', 'غ'],
  ])('reads %s units', (_language, energyUnit, gramUnit) => {
    const label = read(
      photo({
        basis: 'per_100g',
        values: entries('per_100', [
          ['calories', '120', energyUnit],
          ['proteinGrams', '3', gramUnit],
          ['carbsGrams', '20', gramUnit],
          ['fatGrams', '3', gramUnit],
        ]),
      })
    );

    expect(core(label)).toEqual({
      calories: 120,
      proteinGrams: 3,
      carbsGrams: 20,
      fatGrams: 3,
    });
  });

  it('converts printed salt to the sodium in it', () => {
    const label = read(
      photo({
        basis: 'per_100g',
        values: entries('per_100', [
          ['calories', '485', 'kcal'],
          ['proteinGrams', '8,0', 'g'],
          ['carbsGrams', '60,5', 'g'],
          ['fatGrams', '23', 'g'],
          ['saltGrams', '2,78', 'g'],
        ]),
      })
    );

    expect('per100g' in label && label.per100g.sodiumMg).toBe(1112);
  });

  it.each([
    ['before', ['sodiumMg', 'saltGrams'] as const],
    ['after', ['saltGrams', 'sodiumMg'] as const],
  ])('keeps printed sodium when it comes %s salt', (_order, nutrients) => {
    const label = read(
      photo({
        basis: 'per_100g',
        values: entries('per_100', [
          ['calories', '485', 'kcal'],
          ['proteinGrams', '8', 'g'],
          ['carbsGrams', '60', 'g'],
          ['fatGrams', '23', 'g'],
          ...nutrients.map((nutrient): [Entry['nutrient'], string, string] =>
            nutrient === 'sodiumMg'
              ? [nutrient, '1100', 'mg']
              : [nutrient, '2,78', 'g']
          ),
        ]),
      })
    );

    expect('per100g' in label && label.per100g.sodiumMg).toBe(1100);
  });

  it('reads US calories printed without a unit as kcal', () => {
    const label = read(
      photo({
        basis: 'per_serving',
        servingSizeValue: '28',
        servingSizeUnit: 'g',
        values: entries('per_serving', [
          ['calories', '140', ''],
          ['proteinGrams', '2', 'g'],
          ['carbsGrams', '18', 'g'],
          ['fatGrams', '7', 'g'],
        ]),
      })
    );

    expect(core(label).calories).toBe(140);
  });

  it('reads a per-pack table without a printed pack size as one serving', () => {
    const label = read(
      photo({
        basis: 'per_container',
        values: entries('per_container', [
          ['calories', '320', 'kcal'],
          ['proteinGrams', '12', 'g'],
          ['carbsGrams', '45', 'g'],
          ['fatGrams', '10', 'g'],
        ]),
      })
    );

    expect(label.basis).toBe('per_serving');
    expect(label.servingsPerContainer).toBe(1);
    expect(core(label).calories).toBe(320);
  });

  it('takes the basis from the columns printed, not the one the model named', () => {
    const label = read(
      photo({
        basis: 'per_100ml_and_serving',
        values: entries('per_100', [
          ['calories', '44', 'kcal'],
          ['proteinGrams', '0,7', 'g'],
          ['carbsGrams', '9,1', 'g'],
          ['fatGrams', '0,2', 'g'],
        ]),
      })
    );

    expect(label.basis).toBe('per_100ml');
    expect(core(label).fatGrams).toBe(0.2);
  });

  it('drops a thin second column instead of the whole label', () => {
    const label = read(
      photo({
        basis: 'per_100ml_and_serving',
        servingSizeValue: '250',
        servingSizeUnit: 'ml',
        values: [
          ...entries('per_100', [
            ['calories', '44', 'kcal'],
            ['proteinGrams', '0,7', 'g'],
            ['carbsGrams', '9,1', 'g'],
            ['fatGrams', '0,2', 'g'],
          ]),
          ...entries('per_serving', [
            ['proteinGrams', '1,8', 'g'],
            ['fiberGrams', '0,8', 'g'],
          ]),
        ],
      })
    );

    expect(label.origin).toBe('label');
    expect(label.basis).toBe('per_100ml');
    expect(core(label).calories).toBe(44);
  });

  it('reads a menu card per serving', () => {
    const label = read(
      photo({
        photoKind: 'menu_card',
        productName: 'Chicken bowl',
        evidence: '520 kcal P 38g C 52g F 16g',
        basis: 'per_serving',
        values: entries('per_serving', [
          ['calories', '520', 'kcal'],
          ['proteinGrams', '38', 'g'],
          ['carbsGrams', '52', 'g'],
          ['fatGrams', '16', 'g'],
        ]),
      })
    );

    expect(label.origin).toBe('menu');
    expect(label.basis).toBe('per_serving');
    expect(core(label).calories).toBe(520);
  });

  it('keeps every nutrient and the weight a menu prints', () => {
    const label = read(
      photo({
        photoKind: 'menu_card',
        servingSizeValue: '380',
        servingSizeUnit: 'g',
        servingSizeDescription: '1 bowl',
        values: entries('per_serving', [
          ['calories', '520', 'kcal'],
          ['proteinGrams', '42', ''],
          ['saltGrams', '1.8', 'g'],
        ]),
      })
    );

    expect(label).toMatchObject({
      origin: 'menu',
      servingSize: { value: 380, unit: 'g' },
      perServing: { calories: 520, proteinGrams: 42, sodiumMg: 720 },
    });
  });

  it('leaves calories blank when a menu prints only the macros', () => {
    const label = read(
      photo({
        photoKind: 'menu_card',
        values: entries('per_serving', [
          ['proteinGrams', '10', 'g'],
          ['carbsGrams', '20', 'g'],
          ['fatGrams', '5', 'g'],
        ]),
      })
    );

    expect(core(label).calories).toBeNull();
  });

  it('reads a menu that prints calories alone, per 100 g and per serving', () => {
    const label = read(
      photo({
        photoKind: 'menu_card',
        values: [
          ...entries('per_100', [['calories', '60', 'kcal']]),
          ...entries('per_serving', [['calories', '210', 'kcal']]),
        ],
      })
    );

    expect(label).toMatchObject({
      basis: 'per_serving',
      perServing: { calories: 210, proteinGrams: null },
    });
  });

  it('keeps whole-pack numbers on the pack when a smaller serving is printed', () => {
    const pack = photo({
      servingSizeValue: '100',
      servingSizeUnit: 'g',
      values: entries('per_container', [
        ['calories', '600', 'kcal'],
        ['proteinGrams', '12', 'g'],
      ]),
    });

    expect(
      read({ ...pack, netContentValue: '300', netContentUnit: 'g' })
    ).toMatchObject({
      basis: 'per_container',
      netContent: { value: 300, unit: 'g' },
      servingSize: { value: 100, unit: 'g' },
      perContainer: { calories: 600 },
    });
    expect(read(pack)).toMatchObject({
      basis: 'per_serving',
      servingSize: null,
      perServing: { calories: 600 },
    });
  });

  it('splits whole-pack numbers by the printed serving count', () => {
    const pack = photo({
      servingsPerContainer: '3',
      values: entries('per_container', [
        ['calories', '600', 'kcal'],
        ['proteinGrams', '12', 'g'],
      ]),
    });

    expect(
      read({ ...pack, servingSizeValue: '100', servingSizeUnit: 'g' })
    ).toMatchObject({
      basis: 'per_container',
      netContent: { value: 300, unit: 'g' },
      perContainer: { calories: 600 },
    });
    expect(read(pack)).toMatchObject({
      basis: 'per_serving',
      servingsPerContainer: 3,
      perServing: { calories: 200, proteinGrams: 4 },
    });
  });

  it('opens on the pack when both per 100 g and the whole pack are printed', () => {
    const both = photo({
      netContentValue: '397',
      netContentUnit: 'g',
      values: [
        ...entries('per_100', [
          ['calories', '132', 'kcal'],
          ['proteinGrams', '5.2', 'g'],
        ]),
        ...entries('per_container', [
          ['calories', '524', 'kcal'],
          ['proteinGrams', '20.64', 'g'],
        ]),
      ],
    });

    expect(read(both)).toMatchObject({
      basis: 'per_container',
      netContent: { value: 397, unit: 'g' },
      perContainer: { calories: 524 },
    });
    expect(
      read({ ...both, basis: 'per_100g', netContentValue: '' })
    ).toMatchObject({ basis: 'per_100g', per100g: { calories: 132 } });
  });

  it('takes a menu weight from the serving wording when it is only there', () => {
    const label = read(
      photo({
        photoKind: 'menu_card',
        servingSizeValue: '9.2oz (261g)',
        servingSizeDescription: '9.2oz (261g)',
        values: entries('per_serving', [['calories', '500', 'kcal']]),
      })
    );

    expect(label.servingSize).toEqual({ value: 261, unit: 'g' });
  });

  it('reads three decimals as decimals for grams and as thousands for mg', () => {
    const label = read(
      photo({
        values: entries('per_serving', [
          ['calories', '1.250', 'kcal'],
          ['fatGrams', '21.835', 'g'],
          ['sodiumMg', '1,250', 'mg'],
        ]),
      })
    );

    expect(label).toMatchObject({
      perServing: { calories: 1250, fatGrams: 21.835, sodiumMg: 1250 },
    });
  });

  it.each([
    ['1.250', 'g', 500],
    ['0.006', 'g', 2.4],
    ['0,10', 'g', 40],
    ['750', 'mg', 300],
    ['100', '', null],
  ])('turns %s %s of salt into %s mg of sodium', (value, unit, sodiumMg) => {
    const label = read(
      photo({
        values: entries('per_serving', [
          ['calories', '100', 'kcal'],
          ['fatGrams', '2', 'g'],
          ['saltGrams', value, unit],
        ]),
      })
    );

    expect(label).toMatchObject({ perServing: { sodiumMg } });
  });

  it.each([
    ['33', 'cl', { value: 330, unit: 'ml' }],
    ['1,5', 'L', { value: 1500, unit: 'ml' }],
    ['50', 'gram', { value: 50, unit: 'g' }],
    ['1.250', 'kg', { value: 1250, unit: 'g' }],
    ['1.000', 'ml', { value: 1000, unit: 'ml' }],
  ])('reads a pack size of %s %s', (netContentValue, netContentUnit, size) => {
    const can = read(
      photo({
        photoKind: 'product_no_table',
        netContentValue,
        netContentUnit,
        estimate: {
          basis: size.unit === 'ml' ? 'per_100ml' : 'per_100g',
          calories: 42,
          proteinGrams: 0,
          carbsGrams: 10.6,
          fatGrams: 0,
        },
      })
    );

    expect(can.servingSize).toEqual(size);
  });

  it('splits a menu tray by how many it serves', () => {
    const label = read(
      photo({
        photoKind: 'menu_card',
        servingsPerContainer: '3',
        netContentValue: '900',
        netContentUnit: 'g',
        values: entries('per_container', [['calories', '600', 'kcal']]),
      })
    );

    expect(label).toMatchObject({
      servingSize: { value: 300, unit: 'g' },
      servingsPerContainer: 3,
      perServing: { calories: 200 },
    });
  });

  it('takes ml for an unlabelled "per 100" on something the model knows is a drink', () => {
    const label = read(
      photo({
        basis: 'none',
        values: entries('per_100', [
          ['calories', '45', 'kcal'],
          ['carbsGrams', '11', 'g'],
        ]),
        estimate: {
          basis: 'per_100ml',
          calories: 45,
          proteinGrams: 0.1,
          carbsGrams: 11,
          fatGrams: 0,
        },
      })
    );

    expect(label.basis).toBe('per_100ml');
  });

  it('keeps a half-readable table over the estimate', () => {
    const label = read(
      photo({
        values: entries('per_100', [
          ['proteinGrams', '3.2', 'g'],
          ['carbsGrams', '4.8', 'g'],
        ]),
        estimate: {
          basis: 'per_100ml',
          calories: 64,
          proteinGrams: 3.4,
          carbsGrams: 4.7,
          fatGrams: 3.6,
        },
      })
    );

    expect(label.origin).toBe('label');
    expect(core(label)).toEqual({
      calories: null,
      proteinGrams: 3.2,
      carbsGrams: 4.8,
      fatGrams: null,
    });
  });

  it('keeps a menu that prints only per 100 g on that basis', () => {
    const label = read(
      photo({
        photoKind: 'menu_card',
        productName: 'Grill burger',
        evidence: 'per 100 g: 212 kcal, 6,2g, 25g, 8,4g',
        basis: 'per_100g',
        servingSizeValue: '160',
        servingSizeUnit: 'g',
        values: entries('per_100', [
          ['calories', '212', 'kcal'],
          ['proteinGrams', '6,2', 'g'],
          ['carbsGrams', '25', 'g'],
          ['fatGrams', '8,4', 'g'],
        ]),
      })
    );

    expect(label.origin).toBe('menu');
    expect(label.basis).toBe('per_100g');
    expect(label.servingSize).toEqual({ value: 160, unit: 'g' });
    expect(core(label).calories).toBe(212);
  });

  it('estimates a can with no table and marks it', () => {
    const label = read(
      photo({
        photoKind: 'product_no_table',
        productName: 'Cola Zero',
        evidence: 'Cola Zero 330 ml',
        basis: 'none',
        netContentValue: '330',
        netContentUnit: 'ml',
        estimate: {
          basis: 'per_100ml',
          calories: 0.3,
          proteinGrams: 0,
          carbsGrams: 0,
          fatGrams: 0,
        },
      })
    );

    expect(label.origin).toBe('estimate');
    expect(label.confidence).toBe('low');
    expect(label.basis).toBe('per_100ml');
    expect(label.servingSize).toEqual({ value: 330, unit: 'ml' });
    expect(core(label).calories).toBe(0.3);
  });

  it('never estimates for a client that cannot mark an estimate', () => {
    const can = photo({
      photoKind: 'product_no_table',
      basis: 'none',
      estimate: {
        basis: 'per_100ml',
        calories: 42,
        proteinGrams: 0,
        carbsGrams: 10.6,
        fatGrams: 0,
      },
    });

    expect(() => read(can, false)).toThrowError(noLabel);
  });

  it('estimates when a table was seen but no core value could be read', () => {
    const label = read(
      photo({
        values: entries('per_100', [['sodiumMg', '20', 'mg']]),
        estimate: {
          basis: 'per_100ml',
          calories: 42,
          proteinGrams: 0,
          carbsGrams: 10.6,
          fatGrams: 0,
        },
      })
    );

    expect(label.origin).toBe('estimate');
    expect(core(label).calories).toBe(42);
  });

  it.each([
    ['nothing nutritional', photo({ photoKind: 'none', basis: 'none' })],
    [
      'a product it cannot estimate',
      photo({ photoKind: 'product_no_table', basis: 'none' }),
    ],
    [
      'a menu without numbers',
      photo({ photoKind: 'menu_card', basis: 'per_serving' }),
    ],
  ])('reports no label for %s', (_name, raw) => {
    expect(() => read(raw)).toThrowError(noLabel);
  });
});
