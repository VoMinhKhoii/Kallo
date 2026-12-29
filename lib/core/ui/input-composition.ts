export function isComposingKey(event: KeyboardEvent) {
  return event.isComposing || event.keyCode === 229;
}

export function preventComposingEscape(event: KeyboardEvent) {
  if (isComposingKey(event)) event.preventDefault();
}
