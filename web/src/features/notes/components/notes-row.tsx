'use client';

import { useEffect, useEffectEvent } from 'react';
import { useGetProfileQuery } from '@/features/profile/api';
import { useGetAccountQuery } from '@/shared/api/account-api';
import { useT } from '@/shared/lib/i18n/use-t';
import { useTabHidden } from '@/shared/lib/use-tab-hidden';
import { Avatar } from '@/shared/ui/avatar';
import { useGetNotesQuery, type Note } from '../api';
import { NoteBubble } from './note-bubble';
import { NoteWindows } from './note-windows';

// Over the chats: my note, then those of the people around me, the newest first. If they could not be loaded,
// nothing is said: the list of chats below says it, and they are asked for again with the next look at the tab.
export function NotesRow() {
  const t = useT();
  const me = useGetAccountQuery().data?.username ?? '';
  const avatar = useGetProfileQuery(undefined).data?.avatar;
  const { data, refetch } = useGetNotesQuery();

  const hidden = useTabHidden();
  const lookAgain = useEffectEvent(() => void refetch());
  useEffect(() => {
    if (hidden) return () => lookAgain();
  }, [hidden]);

  return (
    <NoteWindows>
      {(open) => (
        <ul aria-label={t('note.list')} className="-mx-4 flex shrink-0 gap-1 overflow-x-auto px-3 [scrollbar-width:none]">
          <li>
            {/* until it is known whether I have a note, a press asks again: a new one would take the place of the old one unseen */}
            <Face note={data?.mine} username={me} avatar={avatar} caption={t('note.mine')} onClick={() => (data ? open(data.mine) : void refetch())} />
          </li>
          {data?.notes.map((note) => (
            <li key={note.username}>
              <Face note={note} username={note.username} avatar={note.avatar} caption={note.name || note.username} onClick={() => open(note)} />
            </li>
          ))}
        </ul>
      )}
    </NoteWindows>
  );
}

type FaceProps = {
  // `null`: no note yet; nothing at all: not known
  note: Note | null | undefined;
  username: string;
  avatar?: string | null;
  caption: string;
  onClick: () => void;
};

function Face({ note, username, avatar, caption, onClick }: FaceProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-22 flex-col items-center rounded-lg p-1 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
    >
      {/* one line or two, the photos stand in one row */}
      <span className="z-10 -mb-3 flex h-11 w-full items-end justify-center">{note !== undefined && <NoteBubble note={note} />}</span>
      <Avatar username={username} link={avatar} className="size-16" />
      <span className="mt-1 w-full truncate text-center text-xs text-muted-foreground">{caption}</span>
    </button>
  );
}
