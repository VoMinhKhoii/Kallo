import {
  box,
  cut,
  layer,
  oval,
  solid,
  stroke,
  union,
} from '../../geometry/geometry.mjs';
import { gear, timepiece } from '../badges.mjs';

function calendar() {
  return cut(
    union(
      box(2.35, 3.3, 19.3, 18.55, 2.65),
      stroke(['M8 2V5', 'M16 2V5'], 2.45)
    ),
    box(1, 7.8, 22, 1.85)
  );
}

export function dates(add) {
  add.group(
    'clock',
    '1 2 3 4 5 6 7 8 9 10 11 12',
    'cutout',
    ([, hands], { name }) =>
      name === 'clock-1' || name === 'clock-11'
        ? cut(
            oval(12, 12, 10.7),
            stroke(
              name === 'clock-1'
                ? 'M11.4 5.65V12.45L14.8 8.2'
                : 'M12.6 5.65V12.45L9.2 8.2',
              1.85
            )
          )
        : timepiece(12, 12, 10.7, hands)
  );
  add.group(
    'clock',
    'alert arrow-down arrow-up arrow-left arrow-right plus check',
    'layered',
    (p, { name }) => {
      const detail =
        name === 'clock-alert' || name === 'clock-plus'
          ? p.slice(1, 3)
          : p.slice(2);
      const hands =
        name === 'clock-alert' ? 'M11 6V12L14 14' : 'M10 5.8V10.9L12.65 12.05';
      return layer(timepiece(12, 12, 10.7, hands), stroke(detail, 2.3));
    }
  );
  add(
    'alarm-clock alarm-clock-check alarm-clock-plus alarm-clock-minus',
    'cutout',
    (p, { name }) => {
      const plain = name === 'alarm-clock';
      const lines = plain ? p[1] : p.slice(5);
      return union(
        timepiece(12, 13, 8.6, lines),
        stroke(plain ? p.slice(2) : p.slice(1, 5), 2.6)
      );
    }
  );
  add('calendar', 'cutout', calendar);
  add.group('calendar', 'check days minus-2 plus-2 x range', 'cutout', (p) =>
    cut(calendar(), stroke(p.slice(4), 2.12))
  );
  add('calendar-1', 'cutout', ([one]) => cut(calendar(), stroke(one, 2.05)));
  add('calendar-fold', 'cutout', () =>
    union(
      cut(calendar(), box(14, 14, 10, 10, 1.15)),
      'M15.8 21V16.6Q15.8 15.8 16.6 15.8H21Z'
    )
  );
  add('calendar-heart', 'layered', ([, heart]) =>
    layer(calendar(), solid(heart))
  );
  add('calendar-clock', 'layered', ([hands]) =>
    layer(calendar(), timepiece(16, 16, 6.7, hands))
  );
  add('calendar-cog', 'layered', () => layer(calendar(), gear(18, 18)));
  add('calendar-search', 'layered', (p) =>
    layer(cut(calendar(), oval(18, 17, 5.6)), stroke([p[2], p[5]], 2.25))
  );
  add('calendar-sync', 'layered', () =>
    union(
      cut(calendar(), box(7.95, 8.22, 16.5, 15.78, 3)),
      stroke(
        [
          'M10.98 10.6V14.45H14.92',
          'M11 14.42l1.5-1.52a5.03 5.03 0 0 1 8 1.22',
          'M21.3 22.03V18.18H17.36',
          'M21.28 18.2l-1.5 1.52a5.03 5.03 0 0 1-8-1.22',
        ],
        2.1
      )
    )
  );
  const accents = {
    'arrow-up': [0, 2],
    'arrow-down': [0, 2],
    'check-2': [6],
    'chevrons-right': [0, 2],
    minus: [0],
    plus: [0, 2],
    'x-2': [1, 2],
  };
  for (const [id, indices] of Object.entries(accents)) {
    add('calendar-' + id, 'layered', (p) =>
      layer(
        calendar(),
        stroke(
          indices.map((i) => p[i]),
          2.35
        )
      )
    );
  }
  add('calendars', 'layered', () =>
    layer(
      cut(box(1.35, 7.35, 15.3, 15.3, 2.65), stroke('M2 13H16', 1.8)),
      cut(
        union(
          box(7.35, 3, 15.3, 14.65, 2.65),
          stroke(['M12 2v2', 'M18 2v2'], 2.25)
        ),
        box(6, 7, 18, 1.8)
      )
    )
  );
}
