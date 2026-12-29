import {
  box,
  cut,
  layer,
  oval,
  solid,
  stroke,
  union,
} from '../../geometry/geometry.mjs';

export function media(add) {
  add('airplay', 'layered', ([, triangle]) =>
    layer(box(1.35, 2.35, 21.3, 15.3, 2.65), solid(triangle, 0.9))
  );
  add('aperture', 'cutout', ([disc, ...blades]) =>
    cut(solid(disc), stroke(blades, 1.86))
  );
  add('boom-box', 'cutout', ([handle, a, b, c, body, l, r]) =>
    cut(
      union(stroke([handle, a, b, c], 2.35), solid(body)),
      solid([l, r], 0.58)
    )
  );
  add('captions film keyboard-music', 'cutout', ([screen, ...lines]) =>
    cut(solid(screen), stroke(lines, 1.96))
  );
  add('hd closed-caption', 'cutout', (p) =>
    cut(solid(p.at(-1)), stroke(p.slice(0, -1), 2.04))
  );
  add('cassette-tape videotape', 'cutout', ([body, a, b, c, d], { name }) =>
    cut(
      solid(body),
      name === 'videotape'
        ? union(solid([b, d], 0.35), stroke([a, c], 1.78))
        : union(solid([a, c], 0.35), stroke([b, d], 1.78))
    )
  );
  add('clapperboard', 'cutout', ([a, lid, body, b]) =>
    layer(solid(body), cut(solid(lid, 0.58), stroke([a, b], 1.92)), 1.37)
  );
  add('clef-bass', 'layered', ([a, b, c, head]) =>
    union(stroke([a, b, c], 2.72), solid(head))
  );
  add('clef-treble', 'redrawn', () =>
    stroke(
      'M10.6 21.13C11.8 22.81 15.33 22.04 14.44 18.97L10.34 5.58C9.44 1.33 15.86 1.27 15.69 4.67C15.58 8.35 6.29 8.28 6.29 13.57C6.29 20.12 17.71 19.28 17.71 13.82C17.71 10.11 11.18 9.82 10.7 13.29',
      2.14
    )
  );
  add('disc', 'cutout', ([outer, hole]) => cut(solid(outer), solid(hole, 1.4)));
  add('disc-2 disc-album', 'cutout', ([outer, hole, dot]) =>
    union(cut(solid(outer), solid(hole, 0.35)), stroke(dot, 3.1))
  );
  add('disc-3', 'cutout', ([outer, a, hole, b]) =>
    cut(solid(outer), stroke([a, b], 1.93), solid(hole, 0.35))
  );
  add('drum', 'layered', ([l, r, head, a, b, c, body]) =>
    layer(
      layer(cut(solid(body), stroke([a, b, c], 1.7)), solid(head, 0.5), 1.36),
      stroke([l, r], 2.25),
      1.34
    )
  );
  add('eject pause gamepad-directional', 'silhouette', (p) => solid(p, 0.67));
  add('fast-forward rewind', 'layered', ([a, b]) =>
    layer(solid(a, 0.6), solid(b, 0.6), 1.25)
  );
  add('skip-back step-back step-forward', 'layered', ([body, bar]) =>
    union(solid(body), stroke(bar, 2.95))
  );
  add('gamepad gamepad-2', 'cutout', ([a, b, c, d, body]) =>
    cut(solid(body), stroke([a, b], 2.05), stroke([c, d], 2.46))
  );
  add('guitar', 'cutout', ([neck, tip, bridge, body]) =>
    cut(
      union(stroke(neck, 3.3), solid([body, tip])),
      stroke(bridge, 1.93),
      oval(11.45, 12.58, 1.74)
    )
  );
  add('headset', 'redrawn', ([, mic]) =>
    union(
      stroke(['M3 13V11A9 9 0 1 1 21 11V15', mic], 2.42),
      box(1.8, 10.45, 6.95, 8.16, 2.4),
      box(15.25, 10.45, 6.95, 8.16, 2.4)
    )
  );
  add('joystick', 'layered', ([body, button, stick, ball]) =>
    union(solid([body, ball]), stroke([button, stick], 2.65))
  );
  add('lens', 'cutout', ([dot, arc, outer]) =>
    cut(solid(outer), stroke(arc, 2.1), stroke(dot, 2.48))
  );
  add('megaphone', 'cutout', ([body, handle, line]) =>
    cut(union(solid(body), solid(handle)), stroke(line, 1.95))
  );
  add('metronome', 'layered', ([tick, arm, body, weight]) =>
    layer(
      cut(solid(body), stroke(tick, 1.9)),
      union(stroke(arm, 2.4), solid(weight, 0.7))
    )
  );
  add('mic mic-audio-lines mic-signal', 'layered', (p) =>
    union(solid(p.at(-1), 0.72), stroke(p.slice(0, -1), 2.28))
  );
  add('mic-vocal', 'layered', ([body, wire, ball]) =>
    layer(union(solid(body, 0.87), stroke(wire, 2.1)), solid(ball))
  );
  add('music', 'layered', ([beam, ...heads]) =>
    union(stroke(beam, 2.7), solid(heads, 0.85))
  );
  add('music-2 music-3', 'layered', ([head, beam]) =>
    union(stroke(beam, 2.85), solid(head, 0.82))
  );
  add('music-4', 'layered', ([beam, flag, ...heads]) =>
    union(stroke([beam, flag], 2.34), solid(heads, 0.82))
  );
  add('piano', 'cutout', ([a, b, c, rail, body, d]) =>
    cut(solid(body), stroke([a, b, c, d, rail], 1.8))
  );
  add('picture-in-picture picture-in-picture-2', 'layered', (p) => {
    const frame = box(2.35, 4.35, 19.3, 14.3, 2.65);
    const front = solid(p.at(-1));
    return layer(
      p.length === 2 ? frame : layer(frame, stroke(p.slice(0, 2), 2.42)),
      front
    );
  });
  add('projector', 'layered', ([a, b, c, lens, body, mark]) =>
    union(
      layer(cut(solid(body), stroke(mark, 2.14)), solid(lens)),
      stroke([a, b, c], 2.32)
    )
  );
  add('speaker', 'cutout', ([body, button, cone, dot]) =>
    union(
      cut(solid(body), solid(cone, 0.37), stroke(button, 2.6)),
      stroke(dot, 3.04)
    )
  );
  add('switch-camera', 'layered', ([a, b, circle, c, d]) =>
    union(stroke([a, b, c, d], 2.5), solid(circle, 0.94))
  );
  add('turntable', 'cutout', ([dot, arm, record, body]) =>
    union(
      cut(solid(body), stroke(arm, 2.12), solid(record, 0.45)),
      stroke(dot, 2.72)
    )
  );
  add('voicemail', 'layered', ([a, b, c]) =>
    union(solid([a, b]), stroke(c, 2.2))
  );
}
