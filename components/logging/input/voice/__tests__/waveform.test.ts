import { expect, it } from 'vitest';
import { voiceMeter } from '../waveform';

it('leaves silence flat and preserves differences between loud words', () => {
  const read = voiceMeter();
  const level = (v: number) => read(new Float32Array([v, -v]));
  expect(level(0)).toBe(0);
  expect(level(0.001)).toBe(0);
  const quiet = level(0.01);
  expect(quiet).toBeGreaterThan(0);
  expect(level(0.04)).toBeGreaterThan(quiet);
  expect(level(0.7)).toBe(1);
  expect(level(0.34)).toBeCloseTo(0.5, 1);
  expect(level(0)).toBe(0);
  expect(voiceMeter()(new Float32Array([0.1]))).toBeGreaterThan(0.75);
});
