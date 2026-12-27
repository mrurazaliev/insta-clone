import { baseApi } from '@/shared/api/base-api';
import type { IncomingCall } from '@/shared/lib/between-features';

// `unread` is the number of chats with new messages; `mark` grows with every change in any chat (ADR-0016),
// `requests` is how many strangers wait for an answer (031), `notifications` is how many notifications are new, `call` rings for this person now
export type News = { unread: number; mark: number; requests: number; notifications: number; call: IncomingCall | null };

export type MessageKind = 'text' | 'photo' | 'post' | 'story' | 'mention' | 'voice' | 'missed_call' | 'missed_video_call' | 'note';

// the other person of a chat; the link works for 15 minutes
export type Peer = { username: string; name: string; avatar: string | null };

export type ChatInList = Peer & {
  unread: boolean;
  // the first 100 characters of the text
  last: { own: boolean; kind: MessageKind; text: string | null; createdAt: string };
};

// one part of the list, the chat with the newest message first
export type ChatsPart = { chats: ChatInList[]; next: string | null };

// the link works for 15 minutes
export type Photo = { link: string; width: number; height: number };

// `bars` are 40 numbers from 0 to 100, how loud its parts are
export type VoiceInChat = { link: string; seconds: number; bars: number[] };

// `caption` is its first 100 characters
export type PostInChat = { id: string; author: string; caption: string; photo: string | null };

export type Reaction = { author: string; emoji: string };

export type Message = {
  id: string;
  // its place in the chat
  number: number;
  // of its last change
  version: number;
  author: string;
  kind: MessageKind;
  text: string | null;
  photo?: Photo;
  voice?: VoiceInChat;
  // `null` when it is no longer available
  post?: PostInChat | null;
  // only whose it is; `null` when this person may not open it
  story?: { author: string } | null;
  // the words of the note it answers (037)
  note?: string | null;
  // at most one of each person
  reactions: Reaction[];
  createdAt: string;
  // only in one's own
  requestId?: string;
};

// only its owner knows that a chat is a request; a declined one becomes ordinary when they write (031)
export type Request = 'waiting' | 'declined' | null;

// The messages go from old to new; `next` is the number before which there are older ones, `seenTo` is how far
// the other person has read.
export type Chat = Peer & { version: number; seenTo: number; request: Request; messages: Message[]; next: number | null };

// what has changed since a version; `more` says that this is not all
export type Changes = { version: number; seenTo: number; request: Request; messages: Message[]; gone: string[]; more: boolean };

// `photo` and `voice` are ids of sent files; the same `requestId` never makes a second message
type NewMessage = { requestId: string } & ({ text: string } | { photo: string; text?: string } | { post: string; text?: string } | { story: string; text: string } | { note: string; text: string } | { voice: string; bars: number[] });

const chatWith = (username: string) => `chats/with/${username}`;

export const chatsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getNews: build.query<News, void>({ query: () => 'chats/news', extraOptions: { quiet: true } }),
    // the chats, or the requests
    getChats: build.infiniteQuery<ChatsPart, 'chats' | 'requests', string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (part) => part.next ?? undefined },
      query: ({ queryArg, pageParam }) => {
        const asked = [queryArg === 'requests' && 'requests=1', pageParam && `after=${encodeURIComponent(pageParam)}`].filter(Boolean);
        return asked.length ? `chats?${asked.join('&')}` : 'chats';
      },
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
    getMessage: build.query<Message, string>({ query: (id) => `messages/${id}`, keepUnusedDataFor: 0 }),
    sendChatPhoto: build.mutation<{ id: string }, Blob>({
      query: (body) => ({ url: 'chat-photos', method: 'POST', body, timeout: 60_000 }),
    }),
    // a browser that cannot record lightly makes several megabytes
    sendChatVoice: build.mutation<{ id: string }, Blob>({
      query: (body) => ({ url: 'chat-voices', method: 'POST', body, timeout: 120_000 }),
    }),
    sendMessage: build.mutation<Message, { username: string } & NewMessage>({
      query: ({ username, ...body }) => ({ url: `${chatWith(username)}/messages`, method: 'POST', body }),
    }),
    answerMessageRequest: build.mutation<null, { username: string; accept: boolean }>({
      query: ({ username, accept }) => ({ url: `${chatWith(username)}/${accept ? 'accept' : 'decline'}`, method: 'POST' }),
    }),
    deleteMessage: build.mutation<null, string>({ query: (id) => ({ url: `messages/${id}`, method: 'DELETE' }) }),
    // without an emoji the reaction is removed
    react: build.mutation<null, { id: string; emoji?: string }>({
      query: ({ id, emoji }) => ({
        url: `messages/${id}/reaction`,
        method: emoji ? 'PUT' : 'DELETE',
        body: emoji && { emoji },
      }),
    }),
    markRead: build.mutation<null, { username: string; to: number }>({
      query: ({ username, to }) => ({ url: `${chatWith(username)}/read`, method: 'PUT', body: { to } }),
      extraOptions: { quiet: true },
    }),
  }),
});

export const {
  useAnswerMessageRequestMutation,
  useDeleteMessageMutation,
  useGetChatsInfiniteQuery,
  useGetChatQuery,
  useMarkReadMutation,
  useReactMutation,
  useSendChatPhotoMutation,
  useSendChatVoiceMutation,
  useSendMessageMutation,
} = chatsApi;

// what the last answer said, without asking
export const useLastNews = () => chatsApi.endpoints.getNews.useQueryState();
export const useOpenChat = (username: string) => chatsApi.endpoints.getChat.useQueryState(username).data;
