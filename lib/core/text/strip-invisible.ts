const NATION_FLAGS =
  /\u{1f3f4}\u{e0067}\u{e0062}(?:\u{e0065}\u{e006e}\u{e0067}|\u{e0073}\u{e0063}\u{e0074}|\u{e0077}\u{e006c}\u{e0073})\u{e007f}/u;
const INVISIBLE =
  /[\u00ad\u061c\u115f\u1160\u180e\u200b\u200e\u200f\u202a-\u202e\u2060-\u2064\u2066-\u206f\u3164\ufeff\uffa0\u{e0000}-\u{e007f}]|[\ufe00-\ufe0d]|[\u{e0100}-\u{e01ef}]/u;
const FLAG_OR_INVISIBLE = new RegExp(
  `(${NATION_FLAGS.source})|${INVISIBLE.source}`,
  'gu'
);

export function stripInvisible(text: string): string {
  return text.replace(FLAG_OR_INVISIBLE, (_, flag?: string) => flag ?? '');
}
