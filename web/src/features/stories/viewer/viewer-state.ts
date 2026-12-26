import type { Links, Story } from '../api';

// a Story of this viewing and whose it is; its links are kept for coming back to it, and `seen` says that it was shown
export type Shown = { author: string; authorAvatar?: string | null; own: boolean; story: Story; links?: Links; seen?: boolean };

// the authors of the row that are known now; a link to one author has none
export type Row = { authors: string[]; more: boolean };

// The viewer keeps the Stories it was given: the server does not give a watched one again (plan 010, D6).
export type ViewerState = {
  // of all the authors so far, in the order they are shown
  items: Shown[];
  // the place of the open one; after the last one while the next author is on the way
  open: number;
  // the last author who was asked for, and whether the answer has come
  asked: string;
  answered: boolean;
  // everybody whose Stories have come, also when there was nothing to show
  authors: string[];
  // grows with every step, so a Story that is opened again starts from the beginning
  turn: number;
};

export type Action =
  // `links` come at once with the one Story of a message
  | { type: 'came'; author: string; authorAvatar?: string | null; own: boolean; stories: Story[]; links?: Links }
  | { type: 'ask'; author: string }
  | { type: 'links'; id: string; links: Links }
  // `gone` when the server gives no link: it ended, was deleted, or was watched before
  | { type: 'shown' | 'gone' | 'deleted'; id: string }
  | { type: 'next' | 'previous' };

export type Step =
  | { kind: 'story'; item: Shown }
  | { kind: 'ask'; author: string }
  // waiting for the Stories of an author, or for the next part of the row
  | { kind: 'loading' | 'row' }
  | { kind: 'unavailable' | 'end' };

export const startViewing = (author: string): ViewerState => ({ items: [], open: 0, asked: author, answered: false, authors: [], turn: 0 });

export function reduceViewer(state: ViewerState, action: Action): ViewerState {
  const { items, open, turn } = state;
  const change = (id: string, part: Partial<Shown>) => items.map((item) => (item.story.id === id ? { ...item, ...part } : item));

  switch (action.type) {
    case 'came': {
      const { author, authorAvatar, own, stories, links } = action;
      return {
        ...state,
        answered: true,
        authors: [...state.authors, author],
        items: [...items, ...stories.map((story) => ({ author, authorAvatar, own, story, links }))],
      };
    }
    case 'ask':
      return { ...state, asked: action.author, answered: false };
    case 'links':
      return { ...state, items: change(action.id, { links: action.links }) };
    case 'shown':
      return { ...state, items: change(action.id, { seen: true }) };
    case 'gone':
    case 'deleted': {
      const place = items.findIndex(({ story }) => story.id === action.id);
      if (place === -1) return state;
      // one that was seen stays in its place and says that it is unavailable (010-AC61)
      if (action.type === 'gone' && items[place]!.seen) return state;
      return { ...state, items: items.toSpliced(place, 1), open: place < open ? open - 1 : open };
    }
    case 'next':
      return { ...state, open: Math.min(open + 1, items.length), turn: turn + 1 };
    case 'previous':
      return { ...state, open: Math.max(open - 1, 0), turn: turn + 1 };
  }
}

// One's own Stories stand before the row, so after them comes its first author.
export const nextAuthor = (row: Row, asked: string): string | undefined => row.authors[row.authors.indexOf(asked) + 1];

// What the viewer has to show or to do now.
export function stepOf({ items, open, asked, answered }: ViewerState, row: Row): Step {
  const item = items[open];
  if (item) return { kind: 'story', item };
  if (!answered) return { kind: 'loading' };
  if (items.length === 0) return { kind: 'unavailable' };

  const author = nextAuthor(row, asked);
  if (author) return { kind: 'ask', author };
  return { kind: row.more ? 'row' : 'end' };
}

// The authors who have nothing more to show to this person.
export const watchedAuthors = ({ authors, items }: ViewerState) =>
  authors.filter((author) => items.every((item) => item.author !== author || item.seen));
