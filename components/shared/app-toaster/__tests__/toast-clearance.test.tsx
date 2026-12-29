// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const css = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8');
const rules = css.match(
  /body:has\([^{]*(?:meal-input|data-scan-dialog)[^{]*\{[^}]*\}/g
);

const toastBottom = () =>
  getComputedStyle(document.body)
    .getPropertyValue('--kallo-toast-bottom')
    .trim();

afterEach(() => {
  document.head.innerHTML = '';
  document.body.innerHTML = '';
});

describe('toast clearance over the scan dialog', () => {
  it('drops the composer clearance while the scan dialog covers Logging', () => {
    expect(rules).toHaveLength(2);
    const style = document.createElement('style');
    style.textContent = rules?.join('\n') ?? '';
    document.head.append(style);
    const composer = document.createElement('textarea');
    composer.id = 'meal-input';
    document.body.append(composer);

    expect(toastBottom()).toBe('6.5rem');

    const dialog = document.createElement('div');
    dialog.setAttribute('data-scan-dialog', '');
    document.body.append(dialog);
    expect(toastBottom()).toBe('24px');

    dialog.remove();
    expect(toastBottom()).toBe('6.5rem');
  });
});
