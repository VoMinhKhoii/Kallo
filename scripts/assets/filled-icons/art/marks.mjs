import { box, cut, oval, solid, stroke, union } from '../geometry/geometry.mjs';

function sortMark(symbol, y) {
  switch (symbol) {
    case 'a':
      return union(
        stroke(`M14.85 ${y + 7}v-4.3a3.15 2.7 0 0 1 6.3 0v4.3`, 2.1),
        stroke(`M15 ${y + 4.65}h6`, 1.8)
      );
    case 'z':
      return stroke(`M14.85 ${y}h6.3l-6.3 7h6.3`, 2.05);
    case '0':
      return cut(
        box(14.1, y - 1.05, 7.8, 9.1, 3.9),
        box(16.2, y + 1, 3.6, 5, 1.8)
      );
    case '1':
      return stroke(`M15.7 ${y + 1.15}l2.55-1.15v7m-2.9 0h5.3`, 2.2);
    default:
      throw new Error('Unknown sort symbol ' + symbol);
  }
}

export function marks(add) {
  const strokes = (width, names) =>
    add(names, 'stroke', (p) => stroke(p, width));
  const solids = (spread, names) =>
    add(names, 'silhouette', (p) => solid(p, spread));
  solids(
    0.75,
    `arrow-big-down arrow-big-left arrow-big-right arrow-big-up astroid bone bookmark cloud cross diamond egg ellipse
    flame folder funnel hexagon lens-concave lens-convex mountain mouse-pointer-2 navigation navigation-2 pen pentagon phone
    plane play puzzle rectangle-goggles rectangle-horizontal rectangle-vertical shirt sparkle squares-unite squircle star
    thermometer triangle triangle-right type-outline volume wrench`
  );
  solids(1.32, 'dot ellipsis-vertical grip grip-horizontal grip-vertical');
  strokes(
    3.2,
    'arrow-down-left arrow-down-right arrow-up-left arrow-up-right asterisk bold italic menu slash'
  );
  strokes(
    2.95,
    `chevron-first chevron-last chevrons-down chevrons-down-up chevrons-left chevrons-left-right chevrons-right
    chevrons-right-left chevrons-up brackets check-check check-line code corner-down-left corner-down-right corner-left-down
    corner-left-up corner-right-down corner-right-up corner-up-left corner-up-right axis-3d unfold-horizontal unfold-vertical
    fold-horizontal fold-vertical move-down move-horizontal move-left move-up move-vertical move-diagonal move-diagonal-2
    move-down-left move-down-right move-up-left move-up-right space terminal type underline x-line-top
    arrow-down-to-line arrow-down-from-line arrow-left-from-line arrow-left-to-line arrow-right-from-line
    arrow-right-to-line arrow-up-from-line arrow-up-to-line arrow-down-up arrow-left-right arrow-right-left arrow-up-down
    equal-approximately equal-not frame hash heading infinity lambda omega pi power redo redo-2 reply rotate-cw rotate-ccw-square
    rotate-cw-square undo refresh-ccw link link-2 maximize maximize-2 minimize minimize-2 move
    parentheses separator-horizontal separator-vertical chart-no-axes-column chart-no-axes-column-decreasing
    chart-no-axes-column-increasing chart-no-axes-gantt kanban tally-1 tally-2 tally-3 tally-4 tally-5 line-style
    text-align-center text-align-end text-align-justify text-align-justify-center text-align-justify-end text-align-justify-start
    text-align-start text-quote strikethrough pilcrow radical sigma`
  );
  strokes(
    2.65,
    `align-center-horizontal align-center-vertical antenna angle arrows-up-from-line audio-lines audio-waveform
    arrow-down-narrow-wide arrow-down-wide-narrow arrow-up-narrow-wide arrow-up-wide-narrow
    braces case-upper chevrons-left-right-ellipsis code-xml crop diff equal-approximately-not expand
    gap-horizontal gap-vertical handle-bottom-right iteration-ccw iteration-cw line-squiggle log-in
    loader merge move-3d option paperclip redo-dot repeat repeat-1 repeat-2 reply-all rotate-3d rss scaling
    scan scan-line scan-face shrink shuffle sliders-vertical
    split table-columns-split table-rows-split text-cursor text-wrap trending-up-down undo-dot unlink unlink-2
    wind wind-arrow-down wind-arrow-up waves-arrow-down waves-arrow-up waves-horizontal
    waves-vertical zodiac-aquarius zodiac-aries zodiac-cancer zodiac-capricorn zodiac-gemini zodiac-leo zodiac-libra
    zodiac-ophiuchus zodiac-pisces zodiac-sagittarius zodiac-scorpio zodiac-taurus zodiac-virgo
    chart-bar chart-bar-decreasing chart-bar-increasing chart-column chart-column-decreasing chart-column-increasing
    chart-gantt chart-line chart-no-axes-combined chart-spline at-sign command dollar-sign euro japanese-yen
    kazakh-tenge nepali-rupee pound-sterling bitcoin georgian-lari indian-rupee turkish-lira phi
    text-cursor-input text-initial remove-formatting person-standing snowflake
    recycle ligature import forward ampersand`
  );
  strokes(
    2.42,
    `a-arrow-down a-arrow-up a-large-small ampersands armenian-dram bangladeshi-taka philippine-peso russian-ruble
    saudi-riyal swiss-franc audio-lines-x bluetooth
    bluetooth-connected bluetooth-searching book-dashed cast clef-alto haze heading-1 heading-2
    heading-3 heading-4 heading-5 letters library list list-check list-checks list-chevrons-down-up list-chevrons-up-down
    list-collapse list-filter list-filter-plus list-indent-decrease list-indent-increase list-minus list-plus
    list-sort-ascending list-sort-descending list-tree list-x logs list-end list-restart list-start message-circle-dashed
    message-circle-dashed-check message-square-dashed nfc notepad-text-dashed pilcrow-left pilcrow-right refresh-ccw-dot
    rotate-cw-fading-clock rotate-ccw-clock rotate-cw-clock section spell-check spell-check-2
    squircle-dashed subscript superscript table-of-contents triangle-dashed variable waves-ladder whole-word case-sensitive
    case-lower text-search binary decimals-arrow-left decimals-arrow-right regex replace replace-all tic-tac-toe
    usb webhook`
  );
  add.group(
    'arrow',
    'up-a-z up-z-a down-a-z down-z-a up-0-1 up-1-0 down-0-1 down-1-0',
    'redrawn',
    (_, { name }) => {
      const [, direction, first, second] = name.split('-');
      const head =
        direction === 'up'
          ? 'M2.6 7.1L6.6 3L10.6 7.1'
          : 'M2.6 16.9L6.6 21L10.6 16.9';
      return union(
        stroke([head, 'M6.6 3V21'], 2.7),
        sortMark(first, 2.5),
        sortMark(second, 14.5)
      );
    }
  );
  add('heading-6', 'redrawn', ([cross, left, right]) =>
    union(
      stroke([cross, left, right], 2.66),
      stroke(['M20.5 8.7Q16.5 12.1 16.5 15.7', oval(19.2, 15.7, 2.7)], 2)
    )
  );
  add('list-ordered', 'redrawn', ([top, middle, bottom]) =>
    union(
      stroke([top, middle, bottom], 2.72),
      stroke(
        [
          'M2.9 4.15L5.05 3V9.6M2.7 9.6H7.1',
          'M2.6 15.6C3.7 13 8.35 13.8 6.65 16.85C5.9 18.2 3.15 19.1 2.65 21H7.25',
        ],
        2
      )
    )
  );
  strokes(3.25, 'signal-zero wifi-zero');
  add(
    'signal signal-high signal-low signal-medium',
    'stroke',
    ([dot, ...bars]) => union(stroke(dot, 3.25), stroke(bars, 2.9))
  );
  add('wifi wifi-high wifi-low', 'stroke', ([dot, ...bars]) =>
    union(stroke(dot, 3.25), stroke(bars, 2.63))
  );
  strokes(2.18, 'atom');
  add(
    'arrow-big-down-dash arrow-big-left-dash arrow-big-right-dash arrow-big-up-dash',
    'layered',
    ([arrow, dash]) => union(solid(arrow, 0.75), stroke(dash, 2.65))
  );
  add(
    'arrow-down-to-dot arrow-up-from-dot divide line-dot-bottom-vertical line-dot-left-horizontal line-dot-right-horizontal line-dot-top-vertical percent',
    'layered',
    (p, { node }) =>
      union(
        p.map((s, i) =>
          node[i][0] === 'circle'
            ? solid(s, node[i][1].r === '1' ? 1.35 : 0.8)
            : stroke(s, 2.9)
        )
      )
  );
  add('locate locate-fixed', 'layered', ([a, b, c, d, lens, dot]) =>
    union(stroke([a, b, c, d, lens], 2.6), ...(dot ? [oval(12, 12, 3.8)] : []))
  );
  const shears = () =>
    cut(
      union(
        oval(8.2, 8, 3.2),
        oval(8.2, 16, 3.2),
        stroke(['M8.2 8L12.56 12', 'M8.2 16L18 7', 'M15.2 14.43L18 17'], 2)
      ),
      oval(8.2, 8, 1.5),
      oval(8.2, 16, 1.5)
    );
  add('square-scissors', 'cutout', (p) => cut(solid(p[5], 1), shears()));
  add('square-bottom-dashed-scissors', 'layered', () =>
    union(
      stroke(
        'M5 21.5A2.5 2.5 0 0 1 2.5 19V5A2.5 2.5 0 0 1 5 2.5H19A2.5 2.5 0 0 1 21.5 5V19A2.5 2.5 0 0 1 19 21.5M9 21.5h1M14 21.5h1',
        2.2
      ),
      shears()
    )
  );
}
