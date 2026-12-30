const notes = new Map();

function flag(names, message) {
  for (const name of names.split(' ')) notes.set(name, message);
}

flag(
  'arrow-up-a-z arrow-up-z-a arrow-down-a-z arrow-down-z-a arrow-down-0-1 arrow-down-1-0 arrow-up-0-1 arrow-up-1-0',
  'The letters and numbers have the same spacing in both orders. Use 18 px when the characters alone explain the sort order.'
);
flag(
  'list-ordered heading-6',
  'At 14 px the numeral takes only a few pixels. Use 18 px for a text editor toolbar.'
);
flag(
  'fingerprint-pattern clef-treble',
  'The narrowest curves are one pixel apart at 14 px. Use 18 px to keep them separate on low-density screens.'
);
flag(
  'signature',
  'The underline sits clear of the pen stroke at 14 px. Use 18 px to show the loop.'
);
flag(
  'book-key folder-key file-key',
  'The key has a transparent center even at 14 px. Use 18 px to make its teeth easier to see.'
);
flag(
  'square-scissors square-bottom-dashed-scissors',
  'Both handles stay open at 14 px. Use 18 px to distinguish the blades and the lower edge of the frame.'
);
flag(
  'calendar-sync globe-code',
  'Use 18 px or larger so the turns in the corner symbol are easy to follow.'
);
flag(
  'globe-lock mail-badge package-search',
  'At 14 px the badge takes priority. Use 18 px to see more of the shape behind it.'
);
flag(
  'file-volume file-signal',
  'The speaker and the signal dot distinguish these two files. Use 18 px when they appear together.'
);
flag(
  'chart-network',
  'The nodes sit clear of the axes at 14 px. Use 18 px to follow the connections.'
);
flag(
  'camera-off radio-off',
  'The center stays solid across the slash. At 14 px, look for the lens ring or the two pairs of radio waves.'
);
flag(
  'shrimp-off beer-off webhook-off',
  'Use 18 px or larger when the silhouette and slash have to communicate the action without a label.'
);
flag(
  'hand-fist hand-grab hand-metal handshake',
  'Use 20 px for gestures. The gaps between the fingers are narrow at 14 px.'
);
flag(
  'brain-cog dna',
  'Use 20 px when the inner geometry matters. The smallest openings can blend into the silhouette at 14 px.'
);
flag(
  'rat squirrel rose origami hop sport-shoe',
  'Use 18 px to preserve the small details inside the silhouette, especially on low-density screens.'
);

export function review(icons) {
  const names = new Set(icons.map((icon) => icon.name));
  for (const name of notes.keys()) {
    if (!names.has(name)) throw new Error('Unknown review item ' + name);
  }
  return notes;
}
