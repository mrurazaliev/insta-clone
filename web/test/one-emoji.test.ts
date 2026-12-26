import { expect, it } from 'vitest';
import { isOneEmoji } from '../src/shared/lib/one-emoji';

it('[009-AC32] a flag, a colour of skin and a joined emoji are one emoji', () => {
  for (const emoji of ['❤️', '😂', '👍🏽', '🇹🇯', '👨‍👩‍👧', '1️⃣']) expect(isOneEmoji(emoji), emoji).toBe(true);
});

it('[009-AC32] a word, a digit, two emoji and nothing are not', () => {
  for (const text of ['', ' ', 'ok', '1', '😂😂', '😂 ', 'a😂']) expect(isOneEmoji(text), text).toBe(false);
});
