import type { OpenedPhoto, PhotoProblem } from '@/shared/lib/photo-file';
import type { Mention } from '../api';

// the file in the frame; the colour is that of the empty place around it
export type ChosenFile = OpenedPhoto & { file: File; color: string };

// a file that did not suit, by its name
export type Problem = { file: string; reason: PhotoProblem };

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
  | { type: 'refused'; problem: Problem; several: boolean };

export const emptyDraft: Draft = { mentions: [], several: false };

// Everything that is put together in the window of a new Story.
export function reduceDraft(draft: Draft, action: DraftAction): Draft {
  switch (action.type) {
    case 'chosen':
      return { mentions: draft.mentions, chosen: action.chosen, several: action.several };

    // what was in the window stays (010-AC11)
    case 'refused':
      return { ...draft, problem: action.problem, several: action.several };
  }
}
