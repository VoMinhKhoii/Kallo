let graphemes: Intl.Segmenter | undefined;

export function graphemePrefix(text: string, maxUnits: number): string {
  if (maxUnits <= 0) return '';
  if (text.length <= maxUnits) return text;
  graphemes ??= new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  const boundary = graphemes.segment(text).containing(maxUnits);
  return text.slice(0, boundary?.index ?? 0);
}
