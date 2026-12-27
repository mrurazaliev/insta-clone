import { useGetNoteQuery, useGetNotesQuery, type Note } from '../api';
import { NoteBubble } from './note-bubble';
import { NoteWindows } from './note-windows';

// The note over the photo of a profile. Of somebody else only when there is one for me; an error says nothing.
export function ProfileNote({ username, mine }: { username: string; mine: boolean }) {
  return mine ? <Mine /> : <Theirs key={username} username={username} />;
}

function Mine() {
  const { data } = useGetNotesQuery();
  return <Bubble note={data?.mine} />;
}

function Theirs({ username }: { username: string }) {
  const { data, isError } = useGetNoteQuery(username);
  return <Bubble note={isError ? undefined : data} />;
}

// `null`: I have no note yet; nothing at all: there is nothing to show
const Bubble = ({ note }: { note: Note | null | undefined }) => (
  <NoteWindows>
    {(open) =>
      note !== undefined && (
        <button
          type="button"
          onClick={() => open(note)}
          // a phone gives a finger enough place, the cloud itself is lower
          className="absolute -top-6 left-0 z-10 flex min-h-11 w-max max-w-32 items-end rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring md:-top-3 md:left-2 md:min-h-0"
        >
          <NoteBubble note={note} />
        </button>
      )
    }
  </NoteWindows>
);
