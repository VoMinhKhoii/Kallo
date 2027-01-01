import { box, cut, layer, oval, stroke, union } from '../geometry/geometry.mjs';

const slash = () => stroke('M2 2L22 22', 2.35);
const crossed = (body) => layer(body, slash(), 1.6);

export function crossedOut(add) {
  add('radio-off', 'redrawn', () =>
    union(
      stroke(
        [
          'M4.93 19.07A10 10 0 0 1 2.84 7.99',
          'M7.76 16.24A6 6 0 0 1 6.04 11.27',
          'M16.24 7.76A6 6 0 0 1 17.96 12.73',
          'M19.07 4.93A10 10 0 0 1 21.16 16.01',
        ],
        2.3
      ),
      oval(12, 12, 3.1),
      slash()
    )
  );
  add('camera-off', 'redrawn', () =>
    union(
      crossed(cut(add.base('camera'), oval(12, 13, 5.15))),
      oval(12, 13, 2.62)
    )
  );
  add('beer-off', 'redrawn', () =>
    crossed(
      union(
        'M4.9 7.15A2.48 2.48 0 0 1 5.6 2.3C8.8 3.38 8.1 1.18 11.1 1.18S13.4 3.27 16.15 2.32A2.55 2.55 0 1 1 16.9 7.35H4.9Z',
        cut(
          union(
            box(3.45, 9.25, 13.7, 13.45, 1.65),
            stroke('M16 10.3H18.25A3.5 3.5 0 0 1 18.25 17.3H16', 2.4)
          ),
          stroke('M7.17 14.8V18.8', 2.28)
        )
      )
    )
  );
  add('shrimp-off', 'redrawn', ([antenna]) =>
    crossed(
      cut(
        union(
          stroke(antenna, 2.2),
          'M20.1 7V9.6A7.25 7.25 0 0 1 12.85 16.85H8.8C5.55 16.85 6.5 20.62 9.86 18.75Q13 17 11.55 20L11.15 20.75L11.82 21.75Q12.77 24.02 10.1 22.99L8.45 22.4C-.08 21.9-1.85 7 9.5 7Z'
        ),
        stroke('M3.75 9Q3.85 14.47 8.23 16.3', 1.92),
        oval(17.25, 10.42, 1.35)
      )
    )
  );
  add('webhook-off', 'redrawn', () =>
    union(
      stroke(
        [
          'M2.48 15.45A3.95 3.95 0 0 0 9.5 19C10.05 17.95 10.73 17.18 12.16 17.18',
          'M6 17.14L8.21 13.25',
          'M8.48 3.4A4.22 4.22 0 0 1 15.89 4.04',
          'M12.22 6.46L14.7 10Q15.7 11.7 18.05 11.94A4.2 4.2 0 0 1 21.93 16.32',
        ],
        2.3
      ),
      slash()
    )
  );
}
