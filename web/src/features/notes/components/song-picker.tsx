import { Music, Search } from 'lucide-react';
import { useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { toTime } from '@/shared/lib/to-time';
import { Button } from '@/shared/ui/button';
import { LoadState } from '@/shared/ui/load-state';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover';
import { useGetSongsQuery, type Song } from '../api';
import { PlaySong } from './song-player';

// The list of melodies with a free licence: each can be listened to before it is chosen.
export function SongPicker({ disabled, onPick }: { disabled: boolean; onPick: (song: Song) => void }) {
  const t = useT();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" disabled={disabled} aria-label={t('note.addSong')} title={t('note.addSong')}>
          <Music aria-hidden className="size-5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label={t('note.addSong')} className="flex h-80 max-h-[60dvh] w-80 max-w-[calc(100vw-2rem)] flex-col gap-2">
        <Songs
          onPick={(song) => {
            onPick(song);
            setIsOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

function Songs({ onPick }: { onPick: (song: Song) => void }) {
  const t = useT();
  const request = useGetSongsQuery();
  const [typed, setTyped] = useState('');
  const text = typed.trim().toLowerCase();

  return (
    <>
      <label className="flex h-11 shrink-0 items-center gap-2 rounded-full bg-muted px-3 focus-within:ring-2 focus-within:ring-ring">
        <Search aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        <input
          type="search"
          aria-label={t('note.searchSong')}
          placeholder={t('note.searchSong')}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
        />
      </label>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <LoadState request={request}>
          {({ songs }) => {
            const found = songs.filter(({ title, author }) => `${title} ${author}`.toLowerCase().includes(text));
            if (found.length === 0) return <p role="status" className="py-4 text-center text-sm text-muted-foreground">{t('note.noSongs')}</p>;
            return (
              <ul>
                {found.map((song) => (
                  <li key={song.id} className="flex items-center gap-1">
                    <PlaySong song={song} className="size-11 shrink-0" />
                    <button
                      type="button"
                      onClick={() => onPick(song)}
                      className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 rounded-lg px-2 py-1 text-left text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate font-semibold">{song.title}</span>
                        <span className="truncate text-muted-foreground">{song.author}</span>
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{toTime(song.seconds)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            );
          }}
        </LoadState>
      </div>
      {/* CC BY asks for it: whose the music is, and where it comes from */}
      <a href="/music/CREDITS.txt" target="_blank" rel="noopener" className="shrink-0 py-1 text-center text-xs text-muted-foreground underline">
        {t('note.credits')}
      </a>
    </>
  );
}
