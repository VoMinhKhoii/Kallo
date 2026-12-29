import { expect, test } from '@playwright/test';

test('the global cursor distinguishes actions, disabled controls and drag handles', async ({
  page,
}) => {
  await page.goto('/en');
  const cursors = await page.evaluate(() => {
    const controls = document.createElement('div');
    controls.innerHTML = `
      <button id="native">Accept</button>
      <input id="submit" type="submit">
      <input id="reset" type="reset">
      <span id="custom" role="button" data-disabled="false">Open</span>
      <div id="scroll" data-slot="select-scroll-up-button" class="cursor-default"></div>
      <button id="disabled" disabled>Dismiss</button>
      <button id="aria" aria-disabled="true">Dismiss</button>
      <button id="radix" data-disabled="">Dismiss</button>
      <div id="handle" role="slider" class="cursor-col-resize"></div>
    `;
    document.body.append(controls);
    const result = Object.fromEntries(
      Array.from(controls.children, (element) => [
        element.id,
        getComputedStyle(element).cursor,
      ])
    );
    controls.remove();
    return result;
  });

  expect(cursors).toEqual({
    native: 'pointer',
    submit: 'pointer',
    reset: 'pointer',
    custom: 'pointer',
    scroll: 'pointer',
    disabled: 'default',
    aria: 'default',
    radix: 'default',
    handle: 'col-resize',
  });
});
