'use client';

import { useCallback, useRef, useState } from 'react';
import { useAppDispatch } from '@/shared/store/hooks';
import { chatsApi, useGetChatQuery, type Changes, type Chat, type Message } from '../api';
import { addOlder, mergeChanges } from '../merge-changes';
import { useOnNews } from '../use-news';

const { getOlder, getChanges } = chatsApi.endpoints;

// The open chat: its last messages, older ones on request, and what changes in it, by itself.
export function useChat(username: string) {
  const dispatch = useAppDispatch();
  // asked for once: read again as a whole, it would lose the older parts
  const request = useGetChatQuery(username, { refetchOnReconnect: false });
  const chat = request.data;
  const [older, setOlder] = useState<{ isFetching: boolean; error?: unknown }>({ isFetching: false });
  const last = useRef<Promise<unknown>>(Promise.resolve());

  const change = useCallback(
    (how: (chat: Chat) => Chat) => void dispatch(chatsApi.util.updateQueryData('getChat', username, how)),
    [dispatch, username],
  );

  // Older parts and changes are read one after another: a part from before a deletion must not bring the message back.
  const inTurn = <T>(read: () => Promise<T>) => {
    const reading = last.current.then(read);
    last.current = reading;
    return reading;
  };

  const loadOlder = async () => {
    if (!chat || chat.next === null || older.isFetching) return;
    const before = chat.next;
    setOlder({ isFetching: true });
    const { data, error } = await inTurn(() =>
      dispatch(getOlder.initiate({ username, before }, { subscribe: false, forceRefetch: true })),
    );
    if (data) change((held) => addOlder(held, data));
    setOlder({ isFetching: false, error });
  };

  // where the next question starts from: a part of the changes is not on the screen yet when the next one is asked
  const readChanges = async (from: number): Promise<boolean> => {
    let since = from;
    let part: Changes | undefined;
    do {
      ({ data: part } = await dispatch(getChanges.initiate({ username, since }, { subscribe: false, forceRefetch: true })));
      if (!part) return false;
      const changes = part;
      change((held) => mergeChanges(held, changes));
      since = part.version;
    } while (part.more);
    return true;
  };

  useOnNews(async () => (chat ? inTurn(() => readChanges(chat.version)) : false));

  const catchUp = async () => chat && inTurn(() => readChanges(chat.version));

  // a sent message is shown at once, without waiting for the news; whoever writes accepts a request
  const add = (message: Message) => change((held) => mergeChanges(held, { version: 0, seenTo: 0, request: null, messages: [message], gone: [] }));

  return { request, chat, older, loadOlder, catchUp, add, change };
}
