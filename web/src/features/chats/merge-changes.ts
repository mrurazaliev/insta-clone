import type { Changes, Chat, Message } from './api';

// A message can come twice: by itself and with the changes, or with two parts. The one that changed last stays.
function join(held: Message[], came: Message[]) {
  const byId = new Map(held.map((message) => [message.id, message]));
  for (const message of came) {
    const known = byId.get(message.id);
    if (!known || known.version < message.version) byId.set(message.id, message);
  }
  return [...byId.values()].sort((one, other) => one.number - other.number);
}

// Puts into the open chat what has changed since its `version`.
export function mergeChanges(chat: Chat, { version, seenTo, request, messages, gone }: Omit<Changes, 'more'>): Chat {
  // a change of a message that is not loaded yet comes with its part of the history
  const { next } = chat;
  const loaded = messages.filter(({ number }) => next === null || number >= next);

  return {
    ...chat,
    version: Math.max(chat.version, version),
    seenTo: Math.max(chat.seenTo, seenTo),
    request,
    messages: join(chat.messages, loaded).filter(({ id }) => !gone.includes(id)),
  };
}

// Puts an older part of the history above what is loaded.
export const addOlder = (chat: Chat, older: Chat): Chat => ({
  ...chat,
  messages: join(chat.messages, older.messages),
  next: older.next,
});

// Shows one's own reaction, or its removal, before the news brings it. The version stays: what comes is newer.
export const setReaction = (chat: Chat, id: string, author: string, emoji?: string): Chat => ({
  ...chat,
  messages: chat.messages.map((message) => {
    if (message.id !== id) return message;
    const others = message.reactions.filter((reaction) => reaction.author !== author);
    return { ...message, reactions: emoji ? [...others, { author, emoji }] : others };
  }),
});

export const dropMessage = (chat: Chat, id: string): Chat => ({
  ...chat,
  messages: chat.messages.filter((message) => message.id !== id),
});
