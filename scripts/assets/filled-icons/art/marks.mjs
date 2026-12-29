import { box, cut, oval, solid, stroke, union } from '../geometry/geometry.mjs';

function sortMark(symbol, y) {
  switch (symbol) {
    case 'a':
      return union(
        stroke(`M14.7 ${y + 6.35}v-3.62a2.95 2.8 0 0 1 5.9 0v3.62`, 2.04),
        stroke(`M15 ${y + 4.06}h5.3`, 1.79)
      );
    case 'z':
      return stroke(`M14.7 ${y}h5.9l-5.9 6.35h5.9`, 2.1);
    case '0':
      return cut(
        box(13.96, y - 1.09, 7.25, 8.53, 3.6),
        box(16.03, y + 1.01, 3.1, 4.33, 1.55)
      );
    case '1':
      return stroke(`M15.45 ${y + 0.28}l2.4-.28v6.35m-2.43 0h4.7`, 2.17);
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
    ([arrow, shaft], { name }) => {
      const [, , first, second] = name.split('-');
      return union(
        stroke([arrow, shaft], 2.68),
        sortMark(first, 3.37),
        sortMark(second, 14.28)
      );
    }
  );
  add('heading-6', 'redrawn', ([cross, left, right]) =>
    union(
      stroke([cross, left, right], 2.66),
      stroke(
        ['M20.65 9.61Q16.7 12.91 16.7 15.65', oval(19.05, 15.65, 2.35)],
        2.02
      )
    )
  );
  add('list-ordered', 'redrawn', ([top, middle, bottom]) =>
    union(
      stroke([top, middle, bottom], 2.72),
      stroke(
        [
          'M3.35 3.92L4.95 3.6V9.45M3.1 9.45H6.91',
          'M2.73 15.8C3.58 13.38 7.81 14.14 6.56 16.68C6.09 17.79 3.46 18.83 3 20.37H7.07',
        ],
        2.03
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
    union(
      stroke(
        [
          'M9.75 14.47L17.65 6.69',
          'M10.12 9.51L12.59 11.92',
          'M14.96 14.52L17.65 17.31',
        ],
        1.95
      ),
      stroke([oval(8.45, 15.68, 2.11), oval(8.45, 8.32, 2.11)], 1.76)
    );
  add('square-scissors', 'cutout', (p) => cut(solid(p[5]), shears()));
  add('square-bottom-dashed-scissors', 'layered', ([a, , frame, b]) =>
    union(stroke([a, frame, b], 2.32), shears())
  );
}
