import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AttemptLimit } from '../src/lib/attemptLimit.js';

const minute = 60_000;

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function take(limit: AttemptLimit, times: number, key = 'a') {
  for (let i = 0; i < times; i++) limit.take(key);
}

it('[002-AC56] reaching the limit closes the key for the block time', () => {
  const limit = new AttemptLimit(5, 15 * minute, 15 * minute);

  take(limit, 4);
  expect(limit.wait('a')).toBe(0);
  take(limit, 1);

  expect(limit.wait('a')).toBe(15 * minute);
  expect(limit.wait('b')).toBe(0);
  vi.advanceTimersByTime(15 * minute);
  expect(limit.wait('a')).toBe(0);
});

it('[002-AC56] tries older than the window are forgotten', () => {
  const limit = new AttemptLimit(5, 15 * minute, 15 * minute);

  take(limit, 4);
  vi.advanceTimersByTime(15 * minute);
  take(limit, 4);

  expect(limit.wait('a')).toBe(0);
});

it('[002-AC67] a place given back does not count, and forget clears the key', () => {
  const limit = new AttemptLimit(2, minute, minute);

  take(limit, 2);
  limit.giveBack('a');
  expect(limit.wait('a')).toBe(0);
  take(limit, 1);
  limit.forget('a');
  expect(limit.wait('a')).toBe(0);
});

it('[002-AC63] without a block time the key opens when the oldest try leaves the window', () => {
  const limit = new AttemptLimit(2, 60 * minute);

  take(limit, 1);
  vi.advanceTimersByTime(10 * minute);
  take(limit, 1);

  expect(limit.wait('a')).toBe(50 * minute);
  vi.advanceTimersByTime(50 * minute);
  expect(limit.wait('a')).toBe(0);
});
