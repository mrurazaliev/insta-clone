// Enter sends what is written in a field of several lines, Shift+Enter starts a new line.
export function sendOnEnter(event: React.KeyboardEvent, send: () => void) {
  if (event.key !== 'Enter' || event.shiftKey) return;
  // Enter that ends a word in an input method, for example a Japanese one; Safari says it only with the code 229
  if (event.nativeEvent.isComposing || event.keyCode === 229) return;
  event.preventDefault();
  send();
}
