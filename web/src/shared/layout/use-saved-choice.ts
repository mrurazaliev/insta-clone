import { useRef } from 'react';

type Answer = { error?: unknown };
type Wait = Promise<Answer> & { abort: () => void };

type Options<T> = {
  value: T;
  show: (value: T) => void;
  // comes back when the server is ready for a change
  wake: () => Wait;
  save: (value: T) => Promise<Answer>;
  onFail: (error: unknown) => void;
};

// A choice is shown at once and saved after it. Choices made meanwhile wait, and only the last of them
// is sent, so the account ends with what is on the screen. If it was not taken, the page goes back to
// what the account holds.
export function useSavedChoice<T>({ value, show, wake, save, onFail }: Options<T>) {
  const last = useRef({ value });
  const wait = useRef<Wait>(null);
  const saving = useRef(false);

  return async (next: T) => {
    show(next);
    last.current = { value: next };
    // a newer choice waits for a sleeping server anew (003-AC39)
    wait.current?.abort();
    // the loop below will send it
    if (saving.current) return;
    saving.current = true;

    let saved = value;
    let choice;
    do {
      choice = last.current;
      wait.current = wake();
      let { error } = await wait.current;
      wait.current = null;
      if (choice !== last.current) continue;

      if (!error) ({ error } = await save(choice.value));
      if (!error) saved = choice.value;
      // a newer choice, if there is one, is tried before going back
      else if (choice === last.current) {
        show(saved);
        onFail(error);
      }
    } while (choice !== last.current);
    saving.current = false;
  };
}
