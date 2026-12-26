// A large photo takes up to half of the server's memory, so files are recreated one by one (ADR-0012).
let last: Promise<unknown> = Promise.resolve();

export function inTurn<T>(work: () => Promise<T>) {
  const result = last.then(work);
  last = result.catch(() => {});
  return result;
}
