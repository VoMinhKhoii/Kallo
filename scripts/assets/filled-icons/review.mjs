const notes = new Map();

function flag(names, message) {
  for (const name of names.split(' ')) notes.set(name, message);
}

flag(
  'arrow-up-a-z arrow-up-z-a arrow-down-a-z arrow-down-z-a arrow-down-0-1 arrow-down-1-0 arrow-up-0-1 arrow-up-1-0 list-ordered heading-6',
  'Check the characters at 14 px on low-density screens. The openings are only one or two pixels wide.'
);
flag(
  'fingerprint-pattern clef-treble dna signature webhook-off',
  'Check that the closely spaced curves remain distinct at 14 px on low-density screens.'
);
flag(
  'book-key folder-key file-key square-scissors square-bottom-dashed-scissors',
  'Check the small interior openings on a low-density display at 14 px.'
);
flag(
  'calendar-sync globe-code globe-lock mail-badge file-volume file-signal package-search brain-cog chart-network',
  'The secondary mark competes with the main shape at 14 px. Prefer 20 px or larger.'
);
flag(
  'camera-off shrimp-off beer-off radio-off',
  'Check the silhouette at 14 px before using it without a label.'
);
flag(
  'hand-fist hand-grab hand-metal handshake',
  'Fine finger and palm details are easiest to distinguish at 20 px or larger.'
);
flag(
  'rat squirrel rose origami hop sport-shoe',
  'Inspect the silhouette on low-density displays at 14 px.'
);

export function review(icons) {
  const names = new Set(icons.map((icon) => icon.name));
  for (const name of notes.keys()) {
    if (!names.has(name)) throw new Error('Unknown review item ' + name);
  }
  return notes;
}
