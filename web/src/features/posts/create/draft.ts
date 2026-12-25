export type Reason = 'type' | 'weight' | 'pixels' | 'broken';
// a file that did not suit, by its name
export type Problem = { file: string; reason: Reason };

export type Photo = {
  id: string;
  name: string;
  file: File;
  // address of a smaller still copy, for the window only
  preview: string;
  width: number;
  height: number;
};

export type Draft = {
  step: 'choose' | 'arrange';
  photos: Photo[];
  // the photo that the buttons act on
  selected?: string;
  // about the last choice of files
  problems: Problem[];
  tooMany: boolean;
};

export type DraftAction =
  | { type: 'added'; photos: Photo[]; problems: Problem[] }
  | { type: 'removed'; id: string }
  | { type: 'selected'; id: string }
  | { type: 'wentTo'; step: Draft['step'] };

const maxPhotos = 30;

export const emptyDraft: Draft = { step: 'choose', photos: [], selected: undefined, problems: [], tooMany: false };

// Everything that is put together in the window of a new post.
export function reduceDraft(draft: Draft, action: DraftAction): Draft {
  switch (action.type) {
    case 'added': {
      const all = [...draft.photos, ...action.photos];
      const photos = all.slice(0, maxPhotos);
      return {
        ...draft,
        step: photos.length > 0 ? 'arrange' : 'choose',
        photos,
        selected: draft.selected ?? photos[0]?.id,
        problems: action.problems,
        tooMany: all.length > maxPhotos,
      };
    }

    case 'removed': {
      const index = draft.photos.findIndex((photo) => photo.id === action.id);
      const photos = draft.photos.filter((photo) => photo.id !== action.id);
      if (photos.length === 0) return emptyDraft;
      return { ...draft, photos, selected: (photos[index] ?? photos.at(-1))?.id, problems: [], tooMany: false };
    }

    case 'selected':
      return { ...draft, selected: action.id };

    case 'wentTo':
      return { ...draft, step: action.step, problems: [], tooMany: false };
  }
}
