import { useRef } from 'react';

type Options<T> = {
  value: T;
  show: (value: T) => void;
  // true when the account took it
  save: (value: T) => Promise<boolean>;
  onFail: () => void;
};

// A choice is shown at once and saved after it. Choices made meanwhile wait, and only the last of them
// is sent, so the account ends with what is on the screen. If it was not taken, the page goes back to
// what the account holds.
export function useSavedChoice<T>({ value, show, save, onFail }: Options<T>) {
  const wanted = useRef(value);
  const saving = useRef(false);

  return async (next: T) => {
    show(next);
    wanted.current = next;
    // the loop below will send it
    if (saving.current) return;
    saving.current = true;

    let saved = value;
    let sent: T;
    do {
      sent = wanted.current;
      const taken = await save(sent);
      if (taken) saved = sent;

      // a newer choice, if there is one, is tried before going back
      if (!taken && wanted.current === sent) {
        show(saved);
        onFail();
      }
    } while (wanted.current !== sent);
    saving.current = false;
  };
}
