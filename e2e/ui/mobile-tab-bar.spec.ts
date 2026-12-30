import { expect, test } from '@playwright/test';
import { Apple, House, PencilLine, Plus, Users } from 'lucide-react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MobileTabRail } from '../../components/app/navigation/mobile/mobile-tab-rail';

const icons = [House, PencilLine, Plus, Apple, Users];

test('the five glyphs stay equally spaced with a 4px inset around the selection', async ({
  page,
}) => {
  await page.goto('/en');
  for (const width of [304, 359, 374, 414, 600]) {
    let initial: number[] | undefined;
    for (const current of [0, 3, 4]) {
      const html = renderToStaticMarkup(
        createElement(
          MobileTabRail,
          { current },
          icons.map((icon, key) => createElement(icon, { key }))
        )
      );
      const layout = await page.evaluate(
        ({ html, width, current }) => {
          const host = document.createElement('div');
          host.style.cssText = `position:fixed;left:0;top:0;width:${width}px`;
          host.innerHTML = html;
          document.body.append(host);
          const rect = (selector: string) =>
            host.querySelector(selector)!.getBoundingClientRect();
          const bar = rect('ul');
          const pill = rect('[data-tab-selection]');
          const add = rect('li:nth-child(3)');
          const center = bar.left + bar.width / 2;
          const centers = Array.from(host.querySelectorAll('li svg'), (svg) => {
            const icon = svg.getBoundingClientRect();
            return icon.left + icon.width / 2;
          });
          let buttonGap = Infinity;
          let clearance = Math.min(
            pill.left - bar.left,
            bar.right - pill.right
          );
          if (current === 3) {
            const path = host.querySelector('path')!;
            const transform = path.getScreenCTM()!;
            const radius = pill.height / 2;
            const length = path.getTotalLength();
            clearance = Infinity;
            for (let i = 0; i <= length; i += 0.5) {
              const { x, y } = path
                .getPointAtLength(i)
                .matrixTransform(transform);
              if (x < center || x > center + 32 || y > pill.bottom) continue;
              buttonGap = Math.min(
                buttonGap,
                Math.hypot(x - center, y - add.top - add.height / 2) -
                  add.height / 2
              );
              const distance = Math.hypot(
                x - pill.left - radius,
                y - pill.top - radius
              );
              clearance = Math.min(clearance, distance - radius);
            }
          }
          host.remove();
          return {
            centers,
            center,
            clearance,
            buttonGap,
            width: bar.width,
            highlight: pill.width,
            selected: pill.left + pill.width / 2,
            top: pill.top - bar.top,
            bottom: bar.bottom - pill.bottom,
          };
        },
        { html, width, current }
      );
      const context = `rail width ${width}, selected slot ${current}`;
      initial ??= layout.centers;
      expect(layout.centers, context).toHaveLength(5);
      expect(layout.width, context).toBe(Math.min(420, width));
      const step = (initial[4] - initial[0]) / 4;
      for (const [index, x] of layout.centers.entries()) {
        expect(x, context).toBeCloseTo(layout.center + (index - 2) * step, 1);
      }
      expect(layout.selected, context).toBeCloseTo(layout.centers[current], 1);
      expect(layout.top, context).toBeCloseTo(4, 1);
      expect(layout.bottom, context).toBeCloseTo(4, 1);
      expect(layout.clearance, context).toBeCloseTo(4, 1);
      if (current === 3) expect(layout.buttonGap, context).toBeCloseTo(4, 1);
      if (width === 374) expect(layout.highlight, context).toBeCloseTo(82, 1);
    }
  }
});
