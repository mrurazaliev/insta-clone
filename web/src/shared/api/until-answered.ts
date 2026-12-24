const second = 1000;

// how long a request waits for a sleeping server (R-098)
export const patience = 90 * second;
// the hosting may hold a request until the server is up, or lose it: ask again after a while
const oneAttempt = 10 * second;
const pause = 2 * second;

type Options<T> = {
  // sends the request once and gives up after `timeout`
  ask: (timeout: number) => Promise<T>;
  // false for silence, a refusal and a page of the hosting
  isAnswer: (result: T) => boolean;
  // when to stop; it can move during the wait
  deadline: () => number;
  signal: AbortSignal;
};

// Repeats a request that changes nothing until the server itself answers.
// Returns the last result when the time is up or the signal stops it.
export async function untilAnswered<T>({ ask, isAnswer, deadline, signal }: Options<T>): Promise<T> {
  const left = () => deadline() - Date.now();

  while (true) {
    const result = await ask(Math.min(oneAttempt, left()));
    if (isAnswer(result) || signal.aborted) return result;

    await sleep(Math.min(pause, left()), signal);
    if (left() <= 0 || signal.aborted) return result;
  }
}

function sleep(time: number, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    };
    const timer = setTimeout(finish, time);
    signal.addEventListener('abort', finish);
  });
}
