import { describe, expect, it } from 'vitest';
import { formatTranscript } from '../format';
import groups from './fixtures/meal-dictation.json';
import recorded from './fixtures/synthetic-results.json';

const words = (text: string) =>
  text
    .normalize('NFC')
    .toLowerCase()
    .match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];

function edits(reference: string[], output: string[]) {
  let previous = Array.from({ length: output.length + 1 }, (_, i) => i);
  for (const [i, expected] of reference.entries()) {
    const next = [i + 1];
    for (const [j, actual] of output.entries()) {
      next.push(
        Math.min(
          previous[j + 1] + 1,
          next[j] + 1,
          previous[j] + Number(expected !== actual)
        )
      );
    }
    previous = next;
  }
  return previous[output.length];
}

const results: Record<string, Record<string, string>> = recorded;
const modes = ['verbatim', 'smart'] as const;
const authors = Object.keys(groups);

it('preserves every selected transcript, including corrections, amounts and omissions', () => {
  const selected = Object.values(results).flatMap((row) =>
    Object.entries(row)
      .filter(([key]) => key.endsWith('verbatim'))
      .map(([, value]) => value)
  );
  expect(selected).toHaveLength(72);
  for (const text of selected) expect(formatTranscript(text)).toBe(text);
});

describe.each([false, true])(
  'Gemini author holdouts, language-matched switches %s',
  (matched) => {
    const samples = Object.entries(groups).flatMap(([author, cases]) =>
      cases.map(({ lang, input }, i) => {
        const reference = words(input);
        const row = results[author + '-' + i];
        const prefix = matched && lang === 'mix' ? 'bilingual_' : '';
        return {
          author,
          reference,
          errors: modes.map((mode) =>
            edits(reference, words(row[prefix + mode]))
          ),
        };
      })
    );

    it('fits the mode on 36 prompts and scores each of the other 18 exactly once per fold', () => {
      let total = 0;
      const heldOut = new Set();
      for (const author of authors) {
        const train = samples.filter((row) => row.author !== author);
        const test = samples.filter((row) => row.author === author);
        expect(train).toHaveLength(36);
        expect(test).toHaveLength(18);
        const costs = modes.map((_, i) =>
          train.reduce((sum, row) => sum + row.errors[i], 0)
        );
        const chosen = costs.indexOf(Math.min(...costs));
        expect(modes[chosen]).toBe('verbatim');
        for (const row of test) {
          total += row.errors[chosen];
          heldOut.add(row.reference.join(' '));
        }
      }
      expect(heldOut.size).toBe(54);
      expect(samples.reduce((sum, row) => sum + row.reference.length, 0)).toBe(
        820
      );
      expect(total).toBe(matched ? 119 : 168);
      expect(samples.reduce((sum, row) => sum + row.errors[1], 0)).toBe(
        matched ? 241 : 285
      );
    });
  }
);
