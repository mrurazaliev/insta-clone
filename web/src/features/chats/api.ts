import { baseApi } from '@/shared/api/base-api';

// `unread` is the number of chats with new messages; `mark` grows with every change in any chat (ADR-0016)
export type News = { unread: number; mark: number };

export type MessageKind = 'text' | 'photo' | 'post' | 'story' | 'mention';

export type ChatInList = {
  username: string;
  unread: boolean;
  // the first 100 characters of the text
  last: { own: boolean; kind: MessageKind; text: string | null; createdAt: string };
};

// one part of the list, the chat with the newest message first
export type ChatsPart = { chats: ChatInList[]; next: string | null };

// someone to write to
export type Person = { username: string; name: string; avatar: string | null };

export type Message = {
  id: string;
  // its place in the chat
  number: number;
  // of its last change
  version: number;
  author: string;
  kind: MessageKind;
  text: string | null;
  createdAt: string;
  // only in one's own
  requestId?: string;
};

// The messages go from old to new; `next` is the number before which there are older ones, `seenTo` is how far
// the other person has read.
export type Chat = { username: string; version: number; seenTo: number; messages: Message[]; next: number | null };

// what has changed since a version; `more` says that this is not all
export type Changes = { version: number; seenTo: number; messages: Message[]; gone: string[]; more: boolean };

const chatWith = (username: string) => `chats/with/${username}`;

export const chatsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getNews: build.query<News, void>({ query: () => 'chats/news', extraOptions: { quiet: true } }),
    getChats: build.infiniteQuery<ChatsPart, void, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (part) => part.next ?? undefined },
      query: ({ pageParam }) => (pageParam ? `chats?after=${encodeURIComponent(pageParam)}` : 'chats'),
    }),
    getPeople: build.query<Person[], string>({
      query: (text) => ({ url: 'chats/people', params: { text } }),
      transformResponse: ({ people }: { people: Person[] }) => people,
    }),
    // The open chat lives here: older parts and changes are put into it (use-chat.ts).
    getChat: build.query<Chat, string>({ query: chatWith, keepUnusedDataFor: 0 }),
    getOlder: build.query<Chat, { username: string; before: number }>({
      query: ({ username, before }) => `${chatWith(username)}?before=${before}`,
      keepUnusedDataFor: 0,
    }),
    getChanges: build.query<Changes, { username: string; since: number }>({
      query: ({ username, since }) => `${chatWith(username)}/changes?since=${since}`,
      keepUnusedDataFor: 0,
    }),
    sendMessage: build.mutation<Message, { username: string; requestId: string; text: string }>({
      query: ({ username, ...body }) => ({ url: `${chatWith(username)}/messages`, method: 'POST', body }),
    }),
    markRead: build.mutation<null, { username: string; to: number }>({
      query: ({ username, to }) => ({ url: `${chatWith(username)}/read`, method: 'PUT', body: { to } }),
      extraOptions: { quiet: true },
    }),
  }),
});

export const { useGetChatsInfiniteQuery, useGetChatQuery, useGetPeopleQuery, useMarkReadMutation, useSendMessageMutation } = chatsApi;

// what the last answer said, without asking
export const useLastNews = () => chatsApi.endpoints.getNews.useQueryState();
