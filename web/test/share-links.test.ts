import { expect, test } from 'vitest';
import { shareLinks } from '@/shared/lib/share-links';

test('[039-AC7] [039-AC8] every application gets the link of the post and nothing else', () => {
  const link = 'https%3A%2F%2Fsite.test%2Fp%2F1';
  expect(shareLinks('https://site.test/p/1')).toEqual({
    Facebook: `https://www.facebook.com/sharer/sharer.php?u=${link}`,
    WhatsApp: `https://wa.me/?text=${link}`,
    Email: `mailto:?body=${link}`,
    Threads: `https://www.threads.com/intent/post?url=${link}`,
    X: `https://x.com/intent/post?url=${link}`,
  });
});
