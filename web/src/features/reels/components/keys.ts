// Whether a key is meant for the page itself, not for a field or a window above it.
export const isForPage = (event: KeyboardEvent) =>
  !event.defaultPrevented && !(event.target as Element).closest('input, textarea, [role=dialog], [role=alertdialog], [role=menu]');
