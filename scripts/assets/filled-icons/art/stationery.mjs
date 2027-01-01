import {
  box,
  cut,
  layer,
  oval,
  solid,
  splitBody,
  stroke,
  union,
} from '../geometry/geometry.mjs';
import { gear, keyBadge, rupee, timepiece } from './badges.mjs';

const inset = (base, lines, width = 2.05) => cut(base, stroke(lines, width));

function book() {
  return cut(box(3.3, 1.3, 17.4, 21.4, 2.9), stroke('M7.35 18.55H21', 2.2));
}

function clipBoard() {
  return layer(
    box(3.35, 3.35, 17.3, 19.3, 2.65),
    box(7.45, 1.3, 9.1, 5, 1.65),
    1.6
  );
}

function notebook() {
  return union(
    box(3.5, 1.35, 17.15, 21.3, 2.65),
    stroke(['M2 6H6', 'M2 10H6', 'M2 14H6', 'M2 18H6'], 2.25)
  );
}

function openFolder() {
  return layer(
    'M1.35 18V5Q1.35 2.25 4 2.25H8Q9.35 2.25 10.15 3.6L10.85 4.7Q11.35 5.35 12.1 5.35H18Q20.1 5.35 20.4 7.8V18Z',
    'M3.1 20.7L6.9 11A2.6 2.6 0 0 1 9.3 9.4H20Q23.45 9.4 22.5 12.7L21 18.6Q20.4 20.7 18.2 20.7Z'
  );
}

export function stationery(add) {
  add('book', 'cutout', book);
  add('book-a', 'cutout', () =>
    inset(book(), ['M7.6 13.4L12 5.05L16.4 13.4', 'M9 11.45H15'], 1.9)
  );
  add.group(
    'book',
    'alert audio check down minus plus text type up x',
    'cutout',
    (p) => inset(book(), splitBody(p).details, 1.95)
  );
  add.group('book', 'bookmark heart', 'cutout', (p) =>
    cut(book(), solid(splitBody(p).details, 0.55))
  );
  add('book-image', 'cutout', ([ridge, , sun]) =>
    cut(book(), sun, stroke(ridge, 1.8))
  );
  add('book-user', 'cutout', () =>
    cut(book(), oval(12, 7.15, 2.6), 'M7.7 14.2a4.3 3.1 0 0 1 8.6 0Z')
  );
  add('book-up-2', 'layered', ([a, , , b, c]) =>
    layer(inset(book(), [a, b]), stroke(c, 2.2), 1.3)
  );
  add('book-headphones', 'cutout', ([, head, ...pads]) =>
    cut(book(), stroke(head, 1.9), solid(pads, 0.95))
  );
  add('book-key', 'layered', () => keyBadge(book(), 17.2, 10.8, 0.58));
  add('book-search', 'layered', ([, a, , b]) =>
    union(cut(book(), oval(17, 18, 5.75)), stroke([a, b], 2.25))
  );
  add('book-lock', 'layered', ([a, , , b]) =>
    layer(book(), union(stroke(a, 2.05), solid(b, 0.85)))
  );
  add('book-copy', 'layered', () =>
    layer(
      inset(box(2.3, 6.3, 13.4, 16.4, 2.5), 'M6 18.65H16'),
      inset(box(8.3, 1.3, 13.4, 16.4, 2.5), 'M12 13.65H22')
    )
  );
  add('book-open', 'cutout', ([spine, pages]) =>
    inset(solid(pages), spine, 1.8)
  );
  add('book-open-text', 'cutout', ([, a, b, , c, d]) =>
    inset(add.base('book-open'), [a, b, c, d], 1.85)
  );
  add('book-open-check', 'layered', ([, tick]) =>
    layer(add.base('book-open'), stroke(tick, 2.45))
  );
  add.group('bookmark', 'check plus minus x', 'cutout', (p) =>
    inset(add.base('bookmark'), splitBody(p).details, 2.3)
  );
  add('clipboard', 'layered', clipBoard);
  add.group('clipboard', 'check list minus plus type x', 'cutout', (p) =>
    inset(clipBoard(), p.slice(2))
  );
  add('clipboard-pen', 'layered', ([, pen]) => layer(clipBoard(), solid(pen)));
  add('clipboard-pen-line', 'layered', (p) =>
    layer(inset(clipBoard(), p[3]), solid(p[4]))
  );
  add.overlay('clipboard', { copy: [3, 4], paste: [0, 2] });
  add('clipboard-clock', 'layered', (p) =>
    layer(clipBoard(), timepiece(16, 16, 6.6, p[0]))
  );
  add.group('copy', 'check minus plus slash', 'cutout', (p) =>
    inset(add.base('copy'), p.slice(0, -2), 2.2)
  );
  add('copy-x', 'cutout', ([, , a, b]) => inset(add.base('copy'), [a, b], 2.2));
  add('notebook', 'cutout', () => inset(notebook(), 'M16 2V22', 1.85));
  add('notebook-dot', 'layered', () =>
    layer(add.base('notebook'), oval(18, 5, 3.8))
  );
  add('notebook-tabs notebook-text', 'cutout', (p) =>
    inset(notebook(), p.slice(5), 1.85)
  );
  add('notepad-text', 'cutout', ([a, b, c, body, ...lines]) =>
    inset(union(solid(body), stroke([a, b, c], 2.35)), lines, 1.95)
  );
  add(
    'receipt receipt-cent receipt-euro receipt-japanese-yen receipt-pound-sterling receipt-russian-ruble receipt-swiss-franc receipt-text receipt-turkish-lira',
    'cutout',
    (p) => {
      const { body, details } = splitBody(p);
      return inset(solid(body), details, 1.95);
    }
  );
  add('receipt-indian-rupee', 'cutout', ([paper]) =>
    cut(solid(paper), rupee())
  );
  add('signature', 'redrawn', () =>
    union(
      stroke(
        'M21.7 16.17Q19.2 11.95 17.55 14.65Q15.05 18.13 13.77 14.31C12.82 11.45 9.25 10.59 5.73 10.59C.72 10.59 1.11 16.65 5.35 16.65C10.58 16.65 9.78 4.76 12.33 2.89C15.07 .92 19.13 4.22 15.33 7.47',
        2.3
      ),
      stroke('M2.84 21H21.16', 2.41)
    )
  );
  add('sticky-note', 'cutout', ([sheet, fold]) =>
    inset(solid(sheet), fold, 1.75)
  );
  add.overlay('sticky-note', {
    check: [0],
    minus: [2],
    plus: [1, 3],
    x: [1, 3],
  });
  add('sticky-notes', 'layered', ([front, a]) =>
    layer(
      inset(
        'M7.35 4Q7.35 1.35 10 1.35H16L22.65 8V14Q22.65 16.65 20 16.65H7.35Z',
        'M16 1.4V7Q16 8 17 8H22.6',
        1.75
      ),
      inset(solid(front), a, 1.75)
    )
  );
  add('folder-closed', 'cutout', ([, seam]) => inset(add.base('folder'), seam));
  add.group(
    'folder',
    'check code down kanban minus plus search-2 up x',
    'cutout',
    (p) => inset(add.base('folder'), splitBody(p).details)
  );
  add('folder-dot', 'cutout', () => cut(add.base('folder'), oval(12, 13, 2.5)));
  add('folder-bookmark', 'cutout', ([tab]) =>
    cut(add.base('folder'), solid(tab, 0.55))
  );
  add('folder-root folder-git', 'cutout', (p) =>
    cut(add.base('folder'), oval(12, 13, 2.7), stroke(p.slice(2), 2.1))
  );
  add('folder-git-2', 'layered', ([branch, , a, b]) =>
    layer(add.base('folder'), union(stroke(branch, 2.2), solid([a, b], 0.8)))
  );
  add('folder-open', 'layered', openFolder);
  add('folder-open-dot', 'cutout', () =>
    cut(openFolder(), oval(14.2, 15.1, 2.15))
  );
  add('folder-archive', 'layered', ([ring, , slot, pull]) =>
    layer(
      inset(add.base('folder'), slot),
      union(stroke(pull, 2.15), solid(ring, 0.65))
    )
  );
  add('folder-clock', 'layered', (p) =>
    layer(add.base('folder'), timepiece(16, 16, 6.65, p[0]))
  );
  add('folder-cog', 'layered', () => layer(add.base('folder'), gear(18, 18)));
  add('folder-lock', 'layered', ([body, , handle]) =>
    layer(add.base('folder'), union(stroke(handle, 2.1), solid(body, 0.8)))
  );
  add('folder-heart folder-pen', 'layered', ([, mark]) =>
    layer(add.base('folder'), solid(mark))
  );
  add('folder-search', 'layered', ([, a, b]) =>
    union(
      cut(add.base('folder'), oval(17, 17, 5.7), box(19, 13, 5, 9)),
      stroke([a, b], 2.25)
    )
  );
  add('folder-sync', 'layered', ([, ...lines]) =>
    union(cut(add.base('folder'), oval(17, 16, 7.95)), stroke(lines, 2.05))
  );
  add.overlay('folder', { input: [1, 2], output: [1, 2], symlink: [1] });
  add('folder-key', 'layered', () =>
    keyBadge(add.base('folder'), 19.35, 19.35, 0.58)
  );
  add('folder-tree', 'layered', ([a, b, ...tree]) =>
    union(solid([a, b]), stroke(tree, 2.4))
  );
  add('folders', 'layered', ([front]) =>
    layer(box(1.35, 7.35, 16.3, 14.3, 2.65), solid(front))
  );
}
