const PREVIEW_MAX = 140;
let graphemes: Intl.Segmenter | undefined;

export function notificationPreview(body: string): string {
  if (body.length <= PREVIEW_MAX) return body;
  graphemes ??= new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  const boundary = graphemes.segment(body).containing(PREVIEW_MAX);
  return body.slice(0, boundary?.index ?? PREVIEW_MAX);
}
