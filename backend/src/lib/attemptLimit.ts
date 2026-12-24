type Entry = { times: number[]; closedUntil: number };

// Counts tries under a key in a moving window. With a block time, reaching the limit closes the key
// for that long. express-rate-limit cannot do this: here a right password clears the count (ADR-0007).
export class AttemptLimit {
  private entries = new Map<string, Entry>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
    private readonly blockMs = 0,
  ) {}

  // 0 while a try is allowed, otherwise how long to wait
  wait(key: string) {
    const entry = this.current(key);
    if (!entry) return 0;
    if (entry.closedUntil) return entry.closedUntil - Date.now();

    return entry.times.length < this.max ? 0 : entry.times[0]! + this.windowMs - Date.now();
  }

  // taken before the try is checked, so many tries at once cannot pass the limit
  take(key: string) {
    this.sweep();
    const entry = this.current(key) ?? { times: [], closedUntil: 0 };
    entry.times.push(Date.now());
    if (this.blockMs && entry.times.length >= this.max) entry.closedUntil = Date.now() + this.blockMs;
    this.entries.set(key, entry);
  }

  // the try turned out not to count
  giveBack(key: string) {
    const entry = this.entries.get(key);
    if (!entry) return;
    entry.times.pop();
    if (entry.times.length < this.max) entry.closedUntil = 0;
  }

  forget(key: string) {
    this.entries.delete(key);
  }

  // the entry without what has run out
  private current(key: string) {
    const entry = this.entries.get(key);
    if (!entry) return undefined;

    const now = Date.now();
    if (entry.closedUntil > now) return entry;

    if (!entry.closedUntil) {
      entry.times = entry.times.filter((time) => time > now - this.windowMs);
      if (entry.times.length > 0) return entry;
    }

    this.entries.delete(key);
    return undefined;
  }

  // keys that are never asked again must not fill the memory
  private sweep() {
    if (this.entries.size < 10_000) return;
    for (const key of this.entries.keys()) this.current(key);
  }
}
