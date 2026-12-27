import { Music, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { EmojiPicker } from '@/features/posts/components/emoji-picker';
import { useGetProfileQuery } from '@/features/profile/api';
import { useGetAccountQuery } from '@/shared/api/account-api';
import { useChange } from '@/shared/api/use-change';
import { useT } from '@/shared/lib/i18n/use-t';
import { sendOnEnter } from '@/shared/lib/send-on-enter';
import { cleanText, isTooLong } from '@/shared/lib/text-rules';
import { Avatar } from '@/shared/ui/avatar';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { Dialog } from '@/shared/ui/dialog';
import { WakingMessage } from '@/shared/ui/waking-message';
import { longestNote, useSaveNoteMutation, type Audience, type Song } from '../api';
import { Cloud } from './note-bubble';
import { SongPicker } from './song-picker';
import { PlaySong } from './song-player';

const audiences = [
  { audience: 'mutual', label: 'note.mutual' },
  { audience: 'close', label: 'note.close' },
] as const;

// The words are written in the cloud itself, above one's own photo.
export function NewNote({ onBusy, onClose }: { onBusy: (busy: boolean) => void; onClose: () => void }) {
  const t = useT();
  const id = useId();
  const me = useGetAccountQuery().data?.username ?? '';
  const avatar = useGetProfileQuery(undefined).data?.avatar;
  const [saveNote] = useSaveNoteMutation();
  const { run, state, waking } = useChange();
  const field = useRef<HTMLTextAreaElement>(null);
  const [typed, setTyped] = useState('');
  const [song, setSong] = useState<Song>();
  const [audience, setAudience] = useState<Audience>('mutual');
  const [error, setError] = useState<unknown>();
  // by what is sent: after a lost answer the same note again is not a second one
  const requestIds = useRef(new Map<string, string>());

  const text = cleanText(typed);
  const tooLong = isTooLong(typed, longestNote);
  const isIdle = state === 'idle';
  const maySend = isIdle && (!!text || !!song) && !tooLong;

  // after the window has remembered what to give the focus back to
  useEffect(() => {
    const timer = setTimeout(() => field.current?.focus());
    return () => clearTimeout(timer);
  }, []);

  // in the place where the person has stopped writing
  const insert = (emoji: string) => {
    const element = field.current!;
    element.setRangeText(emoji, element.selectionStart, element.selectionEnd, 'end');
    setTyped(element.value);
  };

  const send = async () => {
    if (!maySend) return;
    setError(undefined);
    const key = `${audience} ${song?.id} ${text}`;
    const requestId = requestIds.current.get(key) ?? crypto.randomUUID();
    requestIds.current.set(key, requestId);
    onBusy(true);
    const result = await run(() => saveNote({ requestId, text: text || undefined, song: song?.id, audience }));
    onBusy(false);
    if (!result) return;
    if (result.error) setError(result.error);
    else onClose();
  };

  return (
    <Dialog title={t('note.new')} centred onClose={onClose} locked={!isIdle}>
      <form
        className="flex min-h-0 flex-1 flex-col items-center gap-5 overflow-y-auto p-4"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <div className="flex flex-col items-center pt-2">
          <Cloud className="z-10 -mb-5 w-56 px-4 py-3 focus-within:ring-2 focus-within:ring-ring">
            <textarea
              ref={field}
              rows={1}
              aria-label={t('note.field')}
              placeholder={t('note.field')}
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              onKeyDown={sendOnEnter}
              readOnly={!isIdle}
              aria-invalid={tooLong}
              aria-describedby={`${id}-error`}
              className="field-sizing-content max-h-28 w-full resize-none bg-transparent text-center text-base outline-none placeholder:text-muted-foreground"
            />
          </Cloud>
          <Avatar username={me} link={avatar} className="size-32" />
        </div>
        <p id={`${id}-error`} className="min-h-5 text-sm text-danger">
          {tooLong && t('note.long')}
        </p>
        <div className="flex gap-2 [&>button]:size-11 md:[&>button]:size-10">
          <EmojiPicker label={t('chat.emoji')} disabled={!isIdle} onPick={insert} onClosed={() => field.current?.focus()} />
          <SongPicker disabled={!isIdle} onPick={setSong} />
        </div>
        {song && (
          <div className="flex max-w-full items-center gap-1 text-sm">
            <PlaySong key={song.id} song={song} className="size-11 shrink-0 md:size-10" />
            <Music aria-hidden className="size-4 shrink-0" />
            <span className="truncate">{[song.title, song.author].join(' · ')}</span>
            <Button
              variant="ghost"
              size="icon"
              disabled={!isIdle}
              aria-label={t('note.removeSong')}
              title={t('note.removeSong')}
              onClick={() => setSong(undefined)}
              className="size-11 shrink-0 md:size-10"
            >
              <X aria-hidden className="size-4" />
            </Button>
          </div>
        )}
        <fieldset disabled={!isIdle} className="flex flex-wrap justify-center gap-x-6">
          <legend className="sr-only">{t('note.audience')}</legend>
          {audiences.map(({ audience: one, label }) => (
            <label key={one} className="flex min-h-11 items-center gap-2">
              <input type="radio" name={id} checked={audience === one} onChange={() => setAudience(one)} className="size-5 accent-primary" />
              {t(label)}
            </label>
          ))}
        </fieldset>
        {waking && <WakingMessage className="text-sm" />}
        <ChangeError error={error} failed="error.save" />
        <Button type="submit" disabled={!maySend} aria-busy={!isIdle} className="h-11 w-full shrink-0 md:h-9">
          {t('note.share')}
        </Button>
      </form>
    </Dialog>
  );
}
