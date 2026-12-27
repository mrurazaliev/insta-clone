import { Send } from 'lucide-react';
import { useRef, useState } from 'react';
import { useSendMessageMutation } from '@/features/chats/api';
import { errorData } from '@/shared/api/api-error';
import { useChange } from '@/shared/api/use-change';
import { useLocale, useT } from '@/shared/lib/i18n/use-t';
import { cleanText, isTooLong } from '@/shared/lib/text-rules';
import { timeAgo } from '@/shared/lib/time-ago';
import { Avatar } from '@/shared/ui/avatar';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { Dialog } from '@/shared/ui/dialog';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useDeleteNoteMutation, type Note } from '../api';
import { NoteBubble } from './note-bubble';
import { PlaySong } from './song-player';

type Props = { note: Note; onBusy: (busy: boolean) => void; onNew: () => void; onClose: () => void };

// One note: mine can be replaced or deleted, that of somebody else can be answered.
export function OpenNote({ note, onBusy, onNew, onClose }: Props) {
  const t = useT();
  const [locale] = useLocale();
  const [now] = useState(() => new Date());
  const { username, name, avatar, audience, song, createdAt } = note;
  // `run` of the form below locks the window too
  const [isLocked, setIsLocked] = useState(false);
  const lock = (busy: boolean) => {
    setIsLocked(busy);
    onBusy(busy);
  };

  return (
    <Dialog title={audience ? t('note.mine') : name || username} centred onClose={onClose} locked={isLocked}>
      <div className="flex min-h-0 flex-1 flex-col items-center gap-3 overflow-y-auto p-4 text-center">
        <div className="flex max-w-full flex-col items-center pt-2">
          <NoteBubble note={note} className="z-10 -mb-3 max-w-64 px-4 py-3 text-base *:line-clamp-none" />
          <Avatar username={username} link={avatar} className="size-32" />
        </div>
        {song && (
          <div className="flex max-w-full items-center gap-1 text-sm">
            <PlaySong song={song} className="size-11 shrink-0 md:size-10" />
            <span className="truncate">{[song.title, song.author].join(' · ')}</span>
          </div>
        )}
        <p className="text-sm text-muted-foreground">
          <time dateTime={createdAt}>{[timeAgo(new Date(createdAt), now, locale), audience && t(`note.${audience}`)].filter(Boolean).join(' · ')}</time>
        </p>
        {audience ? <Mine onBusy={lock} onNew={onNew} onClose={onClose} /> : <Reply note={note} onBusy={lock} />}
      </div>
    </Dialog>
  );
}

function Mine({ onBusy, onNew, onClose }: Omit<Props, 'note'>) {
  const t = useT();
  const [deleteNote] = useDeleteNoteMutation();
  const { run, state, waking } = useChange();
  const [error, setError] = useState<unknown>();
  const isIdle = state === 'idle';

  const remove = async () => {
    setError(undefined);
    onBusy(true);
    const result = await run(() => deleteNote());
    onBusy(false);
    if (!result) return;
    if (result.error) setError(result.error);
    else onClose();
  };

  return (
    <div className="flex w-full flex-col gap-2">
      {waking && <WakingMessage className="text-sm" />}
      <ChangeError error={error} failed="error.save" />
      <Button disabled={!isIdle} onClick={onNew} className="h-11 md:h-9">
        {t('note.new')}
      </Button>
      <Button variant="ghost" disabled={!isIdle} onClick={() => void remove()} className="h-11 text-danger md:h-9">
        {t('note.delete')}
      </Button>
    </div>
  );
}

// The answer comes to the author as a message with the words of the note (037-AC10).
function Reply({ note: { id, username, name }, onBusy }: { note: Note; onBusy: (busy: boolean) => void }) {
  const t = useT();
  const [sendMessage] = useSendMessageMutation();
  const { run, state, waking } = useChange();
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<unknown>();
  const [isSent, setIsSent] = useState(false);
  // by text: when an answer was lost, the same text again does not make a second message (009-AC18)
  const requestIds = useRef(new Map<string, string>());
  const text = cleanText(typed);
  const isIdle = state === 'idle';
  const maySend = isIdle && !!text && !isTooLong(typed);
  const label = t('note.reply', { name: name || username });

  const send = async () => {
    if (!maySend) return;
    setError(undefined);
    const requestId = requestIds.current.get(text) ?? crypto.randomUUID();
    requestIds.current.set(text, requestId);
    onBusy(true);
    const result = await run(() => sendMessage({ username, requestId, note: id, text }));
    onBusy(false);
    if (!result) return;
    if (result.error) return setError(result.error);
    // the form stays: the same words again are another answer
    requestIds.current.delete(text);
    setTyped('');
    setIsSent(true);
  };

  return (
    <form
      className="flex w-full flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      {waking && <WakingMessage className="text-sm" />}
      {errorData(error).code === 'attachment_gone' ? (
        <p role="alert" className="text-sm text-danger">
          {t('note.gone')}
        </p>
      ) : (
        <ChangeError error={error} failed="error.send" />
      )}
      <p role="status" className="text-sm">
        {isSent && t('chat.sent')}
      </p>
      <div className="flex items-center gap-1 rounded-3xl border p-1 pl-4 focus-within:ring-2 focus-within:ring-ring">
        <input
          aria-label={label}
          placeholder={label}
          value={typed}
          onChange={(event) => {
            setTyped(event.target.value);
            setIsSent(false);
          }}
          readOnly={!isIdle}
          autoComplete="off"
          enterKeyHint="send"
          className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
        />
        <Button type="submit" size="icon" className="size-11 shrink-0 rounded-full md:size-10" aria-label={t('chat.send')} title={t('chat.send')} disabled={!maySend} aria-busy={!isIdle}>
          <Send aria-hidden className="size-5" />
        </Button>
      </div>
    </form>
  );
}
