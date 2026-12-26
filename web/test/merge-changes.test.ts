import { describe, expect, it } from 'vitest';
import type { Chat, Message } from '../src/features/chats/api';
import { addOlder, mergeChanges } from '../src/features/chats/merge-changes';

const message = (number: number, version = number, text = `message ${number}`): Message => ({
  id: `id${number}`,
  number,
  version,
  author: 'boris',
  kind: 'text',
  text,
  reactions: [],
  createdAt: '2026-12-25T12:00:00.000Z',
});
const chat = (messages: Message[], changes: Partial<Chat> = {}): Chat => ({
  username: 'boris',
  name: 'Boris',
  avatar: null,
  version: Math.max(0, ...messages.map(({ version }) => version)),
  seenTo: 0,
  request: null,
  messages,
  next: null,
  ...changes,
});
const nothing = { version: 0, seenTo: 0, request: null, messages: [], gone: [] };
const numbers = ({ messages }: Chat) => messages.map(({ number }) => number);

describe('changes of an open chat', () => {
  it('[009-AC10] a new message comes last, once, however often it comes', () => {
    const changes = { ...nothing, version: 3, messages: [message(3)] };
    const once = mergeChanges(chat([message(1), message(2)]), changes);
    expect(numbers(once)).toEqual([1, 2, 3]);
    expect(once.version).toBe(3);
    expect(mergeChanges(once, changes)).toEqual(once);
  });

  it('[009-AC10] parts that come in another order give the order of the chat', () => {
    const later = mergeChanges(chat([message(1)]), { ...nothing, version: 4, messages: [message(4), message(3)] });
    const all = mergeChanges(later, { ...nothing, version: 2, messages: [message(2)] });
    expect(numbers(all)).toEqual([1, 2, 3, 4]);
    // an older answer does not take the chat back
    expect(all.version).toBe(4);
  });

  it('[009-AC10] a changed message stays in its place, an older look of it changes nothing', () => {
    const changed = mergeChanges(chat([message(1), message(2)]), { ...nothing, version: 3, messages: [message(1, 3, 'new look')] });
    expect(changed.messages.map(({ text }) => text)).toEqual(['new look', 'message 2']);
    expect(mergeChanges(changed, { ...nothing, messages: [message(1)] }).messages).toEqual(changed.messages);
  });

  it('[009-AC10] a deleted one disappears, one that was never shown changes nothing', () => {
    const left = mergeChanges(chat([message(1), message(2)]), { ...nothing, version: 5, gone: ['id1', 'id9'] });
    expect(numbers(left)).toEqual([2]);
  });

  it('[009-AC11] a change in the history that is not loaded leaves no hole', () => {
    const open = chat([message(31), message(32)], { next: 31 });
    const changed = mergeChanges(open, { ...nothing, version: 33, messages: [message(5, 33)] });
    expect(numbers(changed)).toEqual([31, 32]);
    expect(changed.version).toBe(33);
  });

  it('[009-AC39] how far the other person has read never goes back', () => {
    const seen = mergeChanges(chat([message(1)]), { ...nothing, version: 2, seenTo: 1 });
    expect(mergeChanges(seen, nothing).seenTo).toBe(1);
  });

  it('[009-AC11] an older part goes above, without repeats', () => {
    const open = chat([message(3), message(4)], { next: 3 });
    const all = addOlder(open, chat([message(1), message(2), message(3)], { version: 9 }));
    expect(numbers(all)).toEqual([1, 2, 3, 4]);
    // what has changed meanwhile is still asked for from the old place
    expect([all.next, all.version]).toEqual([null, 4]);
  });
});
