import { describe, expect, it } from 'vitest';
import { toBars } from '../src/features/chats/voice/bars';
import { toTime } from '../src/shared/lib/to-time';

describe('[027-AC10] the bars of a voice message', () => {
  it('are 40, and the loudest is 100', () => {
    const bars = toBars(Float32Array.from({ length: 4000 }, (_, i) => (i < 2000 ? 0.1 : 0.2) * (i % 2 ? 1 : -1)));
    expect(bars).toHaveLength(40);
    expect([bars[0], bars[39]]).toEqual([50, 100]);
  });

  it('of silence and of a very short sound are 40 too', () => {
    expect(toBars(new Float32Array(4000))).toEqual(Array(40).fill(0));
    expect(toBars(new Float32Array(3))).toEqual(Array(40).fill(0));
  });
});

it('[027-AC10] the length is in minutes and seconds', () => {
  expect([0, 9.9, 65, 300].map(toTime)).toEqual(['0:00', '0:09', '1:05', '5:00']);
});
