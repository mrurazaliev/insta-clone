import { describe, expect, it } from 'vitest';
import { postTime } from '@/features/posts/post-time';

const now = new Date(2026, 11, 24, 12, 0, 0);
const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;
const ago = (time: number) => new Date(now.getTime() - time);

describe('[005-AC37] [005-AC68] the time of a post in both languages', () => {
  it.each([
    [0, 'just now', 'только что'],
    [minute - 1, 'just now', 'только что'],
    [minute, '1m', '1 мин.'],
    [hour - 1, '59m', '59 мин.'],
    [hour, '1h', '1 ч.'],
    [day - 1, '23h', '23 ч.'],
    [day, '1d', '1 дн.'],
    [7 * day - 1, '6d', '6 дн.'],
    [7 * day, 'December 17', '17 декабря'],
  ])('%i ms ago', (time, english, russian) => {
    expect(postTime(ago(time), now, 'en')).toBe(english);
    expect(postTime(ago(time), now, 'ru')).toBe(russian);
  });

  it('another year is named', () => {
    const post = new Date(2025, 11, 30, 12);

    expect(postTime(post, now, 'en')).toBe('December 30, 2025');
    expect(postTime(post, now, 'ru')).toMatch(/^30 декабря 2025/);
    // a week is still counted in days across the New Year
    expect(postTime(post, new Date(2026, 0, 2, 12), 'en')).toBe('3d');
  });

  it('a clock that is behind the server says «just now»', () => {
    expect(postTime(ago(-5 * minute), now, 'en')).toBe('just now');
  });
});
