import { centred, type Crop } from '@/shared/lib/crop';
import type { ChosenVideo, FileProblem } from '@/features/stories/create/draft';
import type { Look } from '@/shared/lib/photo-look';
import type { Shape } from '@/shared/lib/photo-shapes';

// a file that did not suit, by its name
export type Problem = { file: string; reason: FileProblem };

// a photo, or a video that is shown by its first frame
export type Photo = {
  id: string;
  name: string;
  file: File;
  // address of a smaller still copy, for the window only
  preview: string;
  width: number;
  height: number;
  // of a photo only: a video is seen whole and as it is
  crop: Crop;
  look: Look;
  // what it shows, for those who cannot see it
  alt: string;
  video?: Pick<ChosenVideo, 'cover' | 'losesSound'>;
};

export type Draft = {
  step: 'choose' | 'arrange' | 'look' | 'caption';
  // one for all photos and videos
  shape: Shape;
  photos: Photo[];
  // the photo that the buttons act on
  selected?: string;
  caption: string;
  isAi: boolean;
  // about the last choice of files
  problems: Problem[];
  tooMany: boolean;
  tooManyVideos: boolean;
};

export type DraftAction =
  | { type: 'added'; photos: Photo[]; problems: Problem[] }
  | { type: 'removed'; id: string }
  | { type: 'selected'; id: string }
  | { type: 'shaped'; shape: Shape }
  | { type: 'cropped'; id: string; crop: Crop }
  | { type: 'looked'; id: string; look: Look }
  | { type: 'moved'; id: string; to: number }
  | { type: 'wrote'; caption: string }
  | { type: 'marked'; isAi: boolean }
  | { type: 'described'; id: string; alt: string }
  | { type: 'wentTo'; step: Draft['step'] };

const maxPhotos = 30;
// the server has the same limit in backend/src/services/post.service.ts
const maxVideos = 5;

export const emptyDraft: Draft = {
  step: 'choose',
  shape: 'square',
  photos: [],
  selected: undefined,
  caption: '',
  isAi: false,
  problems: [],
  tooMany: false,
  tooManyVideos: false,
};

// The next step (1) or the one before (-1). Videos have no look, so with them alone nothing is asked about it.
export function stepFrom({ step, photos }: Draft, by: 1 | -1): Draft['step'] {
  const steps: Draft['step'][] = photos.every(({ video }) => video) ? ['choose', 'arrange', 'caption'] : ['choose', 'arrange', 'look', 'caption'];
  return steps[steps.indexOf(step) + by] ?? step;
}

// Everything that is put together in the window of a new post.
export function reduceDraft(draft: Draft, action: DraftAction): Draft {
  switch (action.type) {
    case 'added': {
      let videos = draft.photos.filter(({ video }) => video).length;
      const all = [...draft.photos, ...action.photos.filter(({ video }) => !video || ++videos <= maxVideos)];
      const photos = all.slice(0, maxPhotos);
      return {
        ...draft,
        step: photos.length > 0 ? 'arrange' : 'choose',
        photos,
        selected: draft.selected ?? photos[0]?.id,
        problems: action.problems,
        tooMany: all.length > maxPhotos,
        tooManyVideos: videos > maxVideos,
      };
    }

    case 'removed': {
      const index = draft.photos.findIndex((photo) => photo.id === action.id);
      const photos = draft.photos.filter((photo) => photo.id !== action.id);
      if (photos.length === 0) return { ...emptyDraft, caption: draft.caption, isAi: draft.isAi };
      return { ...draft, photos, selected: (photos[index] ?? photos.at(-1))?.id, problems: [], tooMany: false, tooManyVideos: false };
    }

    case 'selected':
      return { ...draft, selected: action.id };

    case 'shaped':
      return { ...draft, shape: action.shape, photos: draft.photos.map((photo) => ({ ...photo, crop: centred })) };

    case 'cropped':
      return { ...draft, photos: draft.photos.map((photo) => (photo.id === action.id ? { ...photo, crop: action.crop } : photo)) };

    case 'looked':
      return { ...draft, photos: draft.photos.map((photo) => (photo.id === action.id ? { ...photo, look: action.look } : photo)) };

    case 'moved': {
      const from = draft.photos.findIndex((photo) => photo.id === action.id);
      if (from === -1 || from === action.to || !draft.photos[action.to]) return draft;
      const photos = [...draft.photos];
      photos.splice(action.to, 0, ...photos.splice(from, 1));
      return { ...draft, photos, selected: action.id };
    }

    case 'wrote':
      return { ...draft, caption: action.caption };

    case 'marked':
      return { ...draft, isAi: action.isAi };

    case 'described':
      return { ...draft, photos: draft.photos.map((photo) => (photo.id === action.id ? { ...photo, alt: action.alt } : photo)) };

    case 'wentTo': {
      const { photos } = draft;
      // the step with the filters begins at a photo
      const isVideo = photos.find(({ id }) => id === draft.selected)?.video;
      const selected = action.step === 'look' && isVideo ? photos.find(({ video }) => !video)?.id : draft.selected;
      return { ...draft, step: action.step, selected, problems: [], tooMany: false, tooManyVideos: false };
    }
  }
}
