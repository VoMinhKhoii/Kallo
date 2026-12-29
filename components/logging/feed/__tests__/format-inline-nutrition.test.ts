import { expect, it } from 'vitest';
import {
  formatCaloriesOrNA,
  formatLocalizedCaloriesOrNA,
} from '../format-inline-nutrition';

it('keeps public examples plain and localizes meal card calories', () => {
  expect(formatCaloriesOrNA(1399.8)).toBe('1400 kcal');
  expect(formatLocalizedCaloriesOrNA(1399.8, 'en')).toBe('1,400 kcal');
  expect(formatLocalizedCaloriesOrNA(1399.8, 'vi')).toBe('1.400 kcal');
  expect(formatCaloriesOrNA(null)).toBe('N/A');
  expect(formatLocalizedCaloriesOrNA(null, 'vi')).toBe('N/A');
});
