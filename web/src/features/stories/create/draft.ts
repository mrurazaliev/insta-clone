import type { OpenedPhoto, PhotoProblem } from '@/shared/lib/photo-file';
import type { Mention } from '../api';
import { freePlace, maxMentions, type Place } from './sticker-place';

// a video in the frame; its preview is the first frame
export type ChosenVideo = {
  // address of the file itself
  url: string;
  // the first frame, it is sent with the video
  cover: Blob;
  // it has sound, but this browser cannot prepare it
  losesSound: boolean;
};

// the file in the frame; the colour is that of the empty place around it
export type ChosenFile = OpenedPhoto & { file: File; color: string; video?: ChosenVideo };

export type FileProblem = PhotoProblem | 'videoWeight' | 'videoLength' | 'noVideo';

// a file that did not suit, by its name
export type Problem = { file: string; reason: FileProblem };

export type Draft = {
  chosen?: ChosenFile;
  mentions: Mention[];
  // about the last choice
  problem?: Problem;
  // more than one file was dropped
  several: boolean;
};

export type DraftAction =
  | { type: 'chosen'; chosen: ChosenFile; several: boolean }
  | { type: 'refused'; problem: Problem; several: boolean }
  | { type: 'mentioned'; username: string }
  | { type: 'moved'; username: string; place: Place }
  | { type: 'unmentioned'; username: string };

export const emptyDraft: Draft = { mentions: [], several: false };

// Everything that is put together in the window of a new Story.
export function reduceDraft(draft: Draft, action: DraftAction): Draft {
  switch (action.type) {
    case 'chosen':
      return { mentions: draft.mentions, chosen: action.chosen, several: action.several };

    // what was in the window stays (010-AC11)
    case 'refused':
      return { ...draft, problem: action.problem, several: action.several };

    case 'mentioned': {
      const { mentions } = draft;
      if (mentions.length === maxMentions || mentions.some(({ username }) => username === action.username)) return draft;
      return { ...draft, mentions: [...mentions, { username: action.username, ...freePlace(mentions) }] };
    }

    case 'moved':
      return { ...draft, mentions: draft.mentions.map((mention) => (mention.username === action.username ? { ...mention, ...action.place } : mention)) };

    case 'unmentioned':
      return { ...draft, mentions: draft.mentions.filter(({ username }) => username !== action.username) };
  }
}
