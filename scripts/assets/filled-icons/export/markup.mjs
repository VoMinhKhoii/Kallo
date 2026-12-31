export const escapeMarkup = (text) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

export function standalone(d, notice) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
<metadata>${notice}</metadata>
<path fill-rule="evenodd" d="${d}"/>
</svg>
`;
}
