export function formatTranscript(text: string) {
  return text
    .normalize('NFC')
    .replace(/\s+/gu, ' ')
    .trim()
    .replace(
      /(\d) *(?:mi[- ]?li[- ]?l[ií]t|millilit(?:ers?|res?))(?![\p{L}\p{M}\p{N}])/giu,
      '$1 ml'
    )
    .replace(/(\d) +gờ[- ]ram(?![\p{L}\p{M}\p{N}])/giu, '$1 g')
    .replace(
      /(\d) +kilo[- ](?:calo|calories?)(?![\p{L}\p{M}\p{N}])/giu,
      '$1 kcal'
    );
}
