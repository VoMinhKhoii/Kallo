export function preventComposingEscape(event: KeyboardEvent) {
  if (event.isComposing) event.preventDefault();
}
