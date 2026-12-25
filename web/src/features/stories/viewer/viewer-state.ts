import type { Links, Story } from '../api';

// a Story of this viewing and whose it is; its links are kept for coming back to it
export type Shown = { author: string; own: boolean; story: Story; links?: Links };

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
  // grows with every step, so a Story that is opened again starts from the beginning
  turn: number;
};

export type Action =
  | { type: 'came'; author: string; own: boolean; stories: Story[] }
  | { type: 'ask'; author: string }
  | { type: 'links'; id: string; links: Links }
  | { type: 'next' | 'previous' };

export type Step =
  | { kind: 'story'; item: Shown }
  | { kind: 'ask'; author: string }
  // waiting for the Stories of an author, or for the next part of the row
  | { kind: 'loading' | 'row' }
  | { kind: 'unavailable' | 'end' };

export const startViewing = (author: string): ViewerState => ({ items: [], open: 0, asked: author, answered: false, turn: 0 });

export function reduceViewer(state: ViewerState, action: Action): ViewerState {
  const { items, open, turn } = state;

  switch (action.type) {
    case 'came': {
      const { author, own, stories } = action;
      return { ...state, answered: true, items: [...items, ...stories.map((story) => ({ author, own, story }))] };
    }
    case 'ask':
      return { ...state, asked: action.author, answered: false };
    case 'links':
      return { ...state, items: items.map((item) => (item.story.id === action.id ? { ...item, links: action.links } : item)) };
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
