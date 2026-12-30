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
    for (const current of [0, 1, 3, 4]) {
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
          const lift = bar.top + bar.height / 2 - add.top - add.height / 2;
          const side = current - 2;
          let clearance = Math.min(
            pill.left - bar.left,
            bar.right - pill.right
          );
          let unevenAt = -1;
          if (Math.abs(side) === 1) {
            const path = host.querySelector('path')!;
            const local = path.getScreenCTM()!.inverse();
            const radius = pill.height / 2;
            const x = side > 0 ? pill.left + radius : pill.right - radius;
            const y = pill.top + radius;
            clearance = Math.hypot(x - center, lift) - radius - add.width / 2;
            const bend = Math.atan2(Math.abs(x - center), lift);
            for (let i = 0; i <= 160; i++) {
              const angle = (bend * i) / 160;
              const inside = (r: number) =>
                path.isPointInFill(
                  new DOMPoint(
                    x - side * r * Math.sin(angle),
                    y - r * Math.cos(angle)
                  ).matrixTransform(local)
                );
              if (!inside(radius + 3.9) || inside(radius + 4.1)) {
                unevenAt = i;
                break;
              }
            }
          }
          host.remove();
          return {
            centers,
            center,
            clearance,
            lift,
            unevenAt,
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
      expect(layout.lift, context).toBeCloseTo(10.38, 1);
      expect(layout.unevenAt, context).toBe(-1);
      expect(layout.clearance, context).toBeCloseTo(
        current === 1 || current === 3 ? 8 : 4,
        1
      );
      if (width === 374)
        expect(layout.highlight, context).toBeCloseTo(75.19, 1);
    }
  }
});
