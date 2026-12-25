import { describe, expect, it } from 'vitest';
import { formatFigure, formatNutrient } from '../format';

describe('formatFigure', () => {
  it('drops the .0 and reads null as unknown', () => {
    expect(formatFigure(4)).toBe('4');
    expect(formatFigure(2.44)).toBe('2.4');
    expect(formatFigure(null)).toBe('—');
  });
});

describe('formatNutrient', () => {
  it('keeps a trace from reading as 0', () => {
    expect(formatNutrient(0.03)).toBe('0.03');
    expect(formatNutrient(0.14)).toBe('0.14');
    expect(formatNutrient(0.004)).toBe('<0.01');
  });

  it('shows one decimal from 1 up, and 0 as 0', () => {
    expect(formatNutrient(0)).toBe('0');
    expect(formatNutrient(58.54)).toBe('58.5');
    expect(formatNutrient(170)).toBe('170');
  });
});
