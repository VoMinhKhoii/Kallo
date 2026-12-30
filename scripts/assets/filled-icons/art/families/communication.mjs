import {
  box,
  cut,
  layer,
  oval,
  solid,
  splitBody,
  stroke,
  union,
} from '../../geometry/geometry.mjs';
import { timepiece } from '../badges.mjs';

export function communication(add) {
  const mail = () => add.base('mail');
  const heart = () => add.base('heart');
  const bell = () => add.base('bell');
  add.overlay('mail', {
    minus: [2],
    plus: [2, 3],
    x: [2, 3],
    'question-mark': [2, 3],
    warning: [2, 3],
  });
  add('mail-dot', 'layered', (p) => layer(mail(), solid(p[2], 0.85)));
  add('mail-open', 'cutout', ([body, fold]) =>
    cut(solid(body), stroke(fold, 1.85))
  );
  add('mail-pen', 'layered', ([pen]) => layer(mail(), solid(pen)));
  add('mail-badge', 'layered', () =>
    union(
      cut(
        box(1.35, 3.2, 21.3, 17.3, 2.65),
        stroke('M1 6.35L11 12.35Q12 12.94 13 12.35L23 6.35', 2.04),
        box(12.7, 8.12, 14, 17.9, 5.85)
      ),
      oval(18.6, 13, 4),
      cut(
        'M16 15H21L22.57 21.96Q22.93 23.44 21.51 22.61L18.6 20.86L15.69 22.61Q14.27 23.44 14.63 21.96Z',
        oval(18.6, 13, 5.35)
      )
    )
  );
  add('mail-clock', 'layered', (p) =>
    layer(mail(), timepiece(16, 16, 6.65, p[0]))
  );
  add('mail-search', 'layered', (p) =>
    union(cut(mail(), oval(18, 18, 5.7)), stroke(p.slice(3), 2.25))
  );
  add('mailbox', 'cutout', ([body, ...marks]) =>
    cut(solid(body), stroke(marks, 1.9))
  );
  add('mails', 'layered', ([, fold, body]) =>
    layer(
      box(1.35, 8.35, 16.3, 13.3, 2.65),
      cut(solid(body), stroke(fold, 1.7))
    )
  );
  add.overlay('bell', { check: [1], minus: [1], plus: [1, 2] });
  add('bell-dot', 'layered', (p) => layer(bell(), solid(p[2], 0.9)));
  add('bell-ring', 'layered', (p) => union(bell(), stroke([p[1], p[3]], 2.25)));
  add('bell-electric', 'layered', ([a, b, dot, bead, gong, base]) =>
    layer(
      union(stroke([a, b], 2.2), solid([bead, base])),
      cut(solid(gong), stroke(dot, 2.85))
    )
  );
  for (const shape of ['circle', 'square']) {
    const id = 'message-' + shape;
    add.group(
      id,
      'check code more plus reply text warning x ' +
        (shape === 'circle' ? 'question-mark' : 'diff quote'),
      'cutout',
      (p, icon) => {
        const { details } = splitBody(p);
        return cut(
          add.base(id),
          stroke(details, icon.name.endsWith('-more') ? 2.75 : 2.06)
        );
      }
    );
    add(id + '-heart', 'cutout', (p) => cut(add.base(id), solid(p[1], 0.5)));
  }
  add.overlay('message-square', { share: [1, 2] });
  add('message-square-lock', 'layered', ([, a, b]) =>
    layer(add.base('message-square'), union(stroke(a, 2.05), solid(b, 0.85)))
  );
  add('message-square-dot', 'layered', ([, dot]) =>
    layer(add.base('message-square'), solid(dot, 0.85))
  );
  add('messages-circle', 'layered', ([, bubble]) =>
    layer(union(oval(15.5, 15, 7.2), 'M17 21L22.5 22.6L21 17Z'), solid(bubble))
  );
  add('messages-square', 'layered', ([bubble]) =>
    layer(
      union(box(7.35, 8.35, 15.3, 11.3, 2.65), 'M17 19L22.65 22.7V16Z'),
      solid(bubble)
    )
  );
  add.overlay('heart', { minus: [1], plus: [1, 2], x: [0, 1] });
  add('heart-crack', 'cutout', () =>
    cut(
      heart(),
      stroke('M12.1 4.5L10.65 8L13.65 10.5L10.8 13.35L12.2 15.1', 1.97)
    )
  );
  add('heart-pulse', 'cutout', () =>
    cut(
      heart(),
      stroke(
        'M2.65 12.45H8.55L10 10.45L12.3 15.65L14.5 8.55L16.25 12.45H21.35',
        1.8
      )
    )
  );
  add('heart-handshake', 'redrawn', () =>
    cut(
      heart(),
      stroke(
        [
          'M12.6 5.2L8.8 9Q7.5 10.5 9.1 12Q10.45 13.3 12 11.9L14.1 9.8Q15.4 8.6 16.65 9.9L20.4 13.65',
          'M14.95 13.8L17.15 16',
          'M12.25 16.5L14.55 18.8',
        ],
        1.65
      )
    )
  );
  add.overlay('star', { check: [1], plus: [1, 2], x: [0, 2] });
  add('star-minus', 'layered', ([minus]) =>
    union(
      cut(add.base('star'), box(13.4, 15.2, 10, 9, 1.8)),
      stroke(minus, 2.4)
    )
  );
  add('star-half', 'silhouette', ([star]) => solid(star));
  add('moon-star', 'layered', ([a, b]) =>
    union(add.base('moon'), stroke([a, b], 2.3))
  );
  add.group(
    'phone',
    'call incoming missed forwarded outgoing log',
    'layered',
    (p) => union(add.base('phone'), stroke(splitBody(p).details, 2.35))
  );
  add(
    'flag-triangle-left flag-triangle-right',
    'silhouette',
    ([flag], { name }) =>
      union(
        solid(flag),
        stroke(name.endsWith('left') ? 'M18 3V22' : 'M6 3V22', 2.45)
      )
  );
  add('headphones', 'redrawn', () =>
    union(
      stroke('M2.55 17V12A9.45 9.45 0 0 1 21.45 12V17', 2.65),
      box(1.25, 12.2, 7.5, 10.55, 3.6),
      box(15.25, 12.2, 7.5, 10.55, 3.6)
    )
  );
  add.overlay('credit-card', {
    check: [3],
    minus: [3],
    plus: [3, 4],
    x: [3, 4],
  });
}
