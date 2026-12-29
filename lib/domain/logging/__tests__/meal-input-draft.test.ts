// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  readDraft,
  readManualRowsDraft,
  writeDraft,
  writeManualRowsDraft,
} from '@/lib/domain/logging/meal-input-draft';
import {
  readStagedDraft,
  writeStagedDraft,
} from '@/lib/domain/logging/relog/draft';

const row = {
  id: 'row',
  query: 'private meal',
  ingredient: null,
  grams: '150',
};
const entry = {
  stageId: 'stage',
  ref: { kind: 'meal' as const, sourceMealId: 'source' },
  label: 'private lunch',
  partCount: 1,
  summary: {
    totalGrams: 150,
    caloriesKcal: 200,
    proteinG: 10,
    carbohydrateG: 20,
    fatG: 9,
  },
};

beforeEach(() => localStorage.clear());

describe('account-owned composer drafts', () => {
  it('moves an existing account draft to the first opened day only', () => {
    writeDraft('private text', 'A');
    writeStagedDraft([entry], 'A');
    expect(readDraft('B', '2026-05-04')).toBe('');
    expect(readDraft('A', '2026-05-04')).toBe('private text');
    expect(readStagedDraft('A', '2026-05-04')).toEqual([entry]);
    expect(readDraft('A', '2026-05-05')).toBe('');
    expect(readStagedDraft('A', '2026-05-05')).toEqual([]);
    expect(readDraft('A')).toBe('');
    expect(readStagedDraft('A')).toEqual([]);
  });

  it('restores each draft only for its owner', () => {
    writeDraft('private text', 'A');
    writeManualRowsDraft([row], 'A');
    writeStagedDraft([entry], 'A');
    expect(readDraft('A')).toBe('private text');
    expect(readManualRowsDraft('A')).toEqual([row]);
    expect(readStagedDraft('A')).toEqual([entry]);
    expect(readDraft('B')).toBe('');
    expect(readManualRowsDraft('B')[0].query).toBe('');
    expect(readStagedDraft('B')).toEqual([]);
  });
});
