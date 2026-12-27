import { Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button, type ButtonProps } from '@/shared/ui/button';
import type { Song } from '../api';

// one plays at a time
let playing: HTMLAudioElement | null = null;

// Turns a melody on and off. It never plays by itself, and stops when the button goes away.
export function PlaySong({ song, ...props }: { song: Song } & Omit<ButtonProps, 'onClick' | 'children'>) {
  const t = useT();
  const audio = useRef<HTMLAudioElement>(null);
  const [isOn, setIsOn] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const label = `${t(isOn ? 'note.pause' : 'note.play')}: ${song.title}`;
  const Icon = isOn ? Pause : Play;

  useEffect(() => {
    const element = audio.current;
    return () => element?.pause();
  }, []);

  const toggle = async () => {
    const element = audio.current!;
    if (isOn) return element.pause();
    setHasFailed(false);
    if (playing !== element) playing?.pause();
    playing = element;
    try {
      await element.play();
    } catch (err) {
      // «AbortError»: it was paused before it began
      if ((err as Error).name !== 'AbortError') setHasFailed(true);
    }
  };

  return (
    <>
      <audio ref={audio} src={`/music/${song.id}.m4a`} preload="none" onPlay={() => setIsOn(true)} onPause={() => setIsOn(false)} />
      <Button variant="ghost" size="icon" aria-label={label} title={label} onClick={() => void toggle()} {...props}>
        <Icon aria-hidden className="size-5 fill-current" />
      </Button>
      {hasFailed && (
        <span role="alert" className="text-xs text-danger">
          {t('error.load')}
        </span>
      )}
    </>
  );
}
