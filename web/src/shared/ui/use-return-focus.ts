import { useRef } from 'react';

// After a window closes, the focus goes back to the button that opened it,
// or to the content of the page when the button is gone (005-AC70).
export function useReturnFocus() {
  const opener = useRef<Element>(null);

  const onOpenAutoFocus = () => {
    opener.current = document.activeElement;
  };

  const onCloseAutoFocus = (event: Event) => {
    event.preventDefault();
    const button = opener.current;
    if (button !== document.body && button?.checkVisibility()) (button as HTMLElement).focus();
    // two windows can close together: the other one may have found its button
    else if (document.activeElement === document.body) document.querySelector('main')?.focus();
  };

  return { onOpenAutoFocus, onCloseAutoFocus };
}
