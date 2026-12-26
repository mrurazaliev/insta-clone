import { useGetNoteQuery, useGetNotesQuery, type Note } from '../api';
import { NoteBubble } from './note-bubble';
import { NoteWindows } from './note-windows';

// The note over the photo of a profile. Of somebody else only when there is one for me; an error says nothing.
export function ProfileNote({ username, mine }: { username: string; mine: boolean }) {
  return mine ? <Mine /> : <Theirs username={username} />;
}

function Mine() {
  const { data } = useGetNotesQuery();
  return data ? <Bubble note={data.mine} /> : null;
}

function Theirs({ username }: { username: string }) {
  // `currentData`: not the note of the profile that was open before
  const { currentData, isError } = useGetNoteQuery(username);
  return currentData && !isError ? <Bubble note={currentData} /> : null;
}

const Bubble = ({ note }: { note: Note | null }) => (
  <NoteWindows note={note}>
    {(open) => (
      <button type="button" onClick={open} className="absolute -top-4 left-0 z-10 w-max max-w-32 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring md:-top-3 md:left-2">
        <NoteBubble note={note} />
      </button>
    )}
  </NoteWindows>
);
