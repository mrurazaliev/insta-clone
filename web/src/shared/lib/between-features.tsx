'use client';

import { createContext, useContext } from 'react';

export type StoryMessageProps = { ref: React.Ref<{ tryClose: () => boolean }>; author: string; storyId: string; onClose: () => void };

export type CallPeer = { username: string; name: string; avatar: string | null };
// a call that rings for this person
export type RingingCall = { id: string; peer: CallPeer; video: boolean };

// What one feature does for another: they do not import each other, the layout joins them (plan 009, D12).
type BetweenFeatures = {
  // the field for a text to the author of a Story; `tryClose` says whether it may close, and asks when a text would be lost
  StoryMessageForm: React.ComponentType<StoryMessageProps>;
  // opens the one Story of a message; whose it is, is known already
  openStory: (messageId: string, author: string) => void;
  // opens the choice of a chat for a post
  sendPost: (postId: string) => void;
  // calls the person of a chat (028)
  startCall: (peer: CallPeer, video: boolean) => void;
  // the chats ask for news, and a ringing call comes with the answer (ADR-0018)
  noticeCall: (call: RingingCall) => void;
};

const Context = createContext<BetweenFeatures>({ sendPost: () => {}, openStory: () => {}, StoryMessageForm: () => null, startCall: () => {}, noticeCall: () => {} });

export const BetweenFeaturesProvider = Context.Provider;
export const useBetweenFeatures = () => useContext(Context);
