import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { patience, untilAnswered } from '@/shared/api/until-answered';

beforeEach(() => {
  vi.useFakeTimers({ now: 0 });
});

afterEach(() => {
  vi.useRealTimers();
});

// asks a server that says nothing useful until the given moment
function start({ answersAt = Infinity, deadline = () => patience, signal = new AbortController().signal } = {}) {
  const asked: number[] = [];
  const done = vi.fn();
  void untilAnswered({
    ask: async () => {
      asked.push(Date.now());
      return Date.now() >= answersAt ? 'answer' : 'nothing';
    },
    isAnswer: (result) => result === 'answer',
    deadline,
    signal,
  }).then((result) => done(result, Date.now()));
  return { asked, done };
}

describe('[003-AC14] a request is repeated until the server answers', () => {
  it('and not once more after that', async () => {
    const { asked, done } = start({ answersAt: 30_000 });

    await vi.advanceTimersByTimeAsync(200_000);

    expect(done).toHaveBeenCalledExactlyOnceWith('answer', asked.at(-1));
    expect(asked.at(-1)).toBeGreaterThanOrEqual(30_000);
    expect(asked.at(-1)).toBeLessThan(33_000);
  });

  it('for 90 seconds at most, a few seconds apart', async () => {
    const { asked, done } = start();

    await vi.advanceTimersByTimeAsync(89_999);
    expect(done).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);

    expect(done).toHaveBeenCalledExactlyOnceWith('nothing', 90_000);
    // the server lets in 600 requests a minute from one address
    expect(asked.length).toBeLessThan(60);
  });

  it('longer when the deadline is moved during the wait', async () => {
    let deadline = patience;
    const { done } = start({ deadline: () => deadline });

    await vi.advanceTimersByTimeAsync(60_000);
    deadline = 60_000 + patience;
    await vi.advanceTimersByTimeAsync(89_999);
    expect(done).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);

    expect(done).toHaveBeenCalledOnce();
  });

  it('until it is stopped', async () => {
    const stop = new AbortController();
    const { asked, done } = start({ signal: stop.signal });
    await vi.advanceTimersByTimeAsync(5_000);
    const before = asked.length;

    stop.abort();
    await vi.advanceTimersByTimeAsync(200_000);

    expect(done).toHaveBeenCalledExactlyOnceWith('nothing', 5_000);
    expect(asked).toHaveLength(before);
  });
});
