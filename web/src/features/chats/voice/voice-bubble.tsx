import { Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { toTime } from '@/shared/lib/to-time';
import { cn } from '@/shared/lib/utils';

// only one plays at a time
let playing: HTMLAudioElement | null = null;

type Props = {
  link: string;
  seconds: number;
  bars: number[];
  own: boolean;
  // goes on from this second at once: its link was renewed while it was played
  goOnFrom?: number;
  onError?: (at: number) => void;
};

// A voice message: a round button, the sound in bars that fill while it plays, and the length.
export function VoiceBubble({ link, seconds, bars, own, goOnFrom, onError }: Props) {
  const t = useT();
  const audio = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [at, setAt] = useState(goOnFrom ?? 0);

  const play = (from: number) => {
    const element = audio.current!;
    if (playing !== element) playing?.pause();
    playing = element;
    element.currentTime = from;
    // a failure comes to `onError` too
    element.play().catch(() => {});
  };

  useEffect(() => {
    const element = audio.current;
    if (goOnFrom !== undefined) play(goOnFrom);
    return () => {
      element?.pause();
      if (playing === element) playing = null;
    };
  }, [goOnFrom]);

  const move = (to: number) => {
    setAt(to);
    audio.current!.currentTime = to;
  };

  const Icon = isPlaying ? Pause : Play;
  const label = t(isPlaying ? 'chat.pause' : 'chat.play');

  return (
    <div className={cn('flex max-w-full min-w-0 items-center gap-2 rounded-3xl py-1.5 pr-3 pl-1.5', own ? 'bg-primary text-primary-foreground' : 'bg-muted')}>
      <audio
        ref={audio}
        src={link}
        preload="none"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onTimeUpdate={(event) => setAt(Math.min(event.currentTarget.currentTime, seconds))}
        onEnded={() => move(0)}
        onError={() => onError?.(at)}
      />
      <button
        type="button"
        aria-label={label}
        title={label}
        onClick={() => (isPlaying ? audio.current!.pause() : play(at))}
        className={cn(
          'flex size-9 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
          own ? 'bg-primary-foreground text-primary' : 'bg-foreground text-background',
        )}
      >
        <Icon aria-hidden className="size-4 fill-current" />
      </button>
      <span className="relative flex h-8 w-40 min-w-24 shrink items-center justify-between rounded-sm has-focus-visible:ring-2 has-focus-visible:ring-current">
        {bars.map((loud, i) => (
          <span
            key={i}
            style={{ height: `${Math.max(loud, 12)}%` }}
            className={cn('w-0.5 rounded-full bg-current', i >= (at / seconds) * bars.length && 'opacity-40')}
          />
        ))}
        {/* unseen above the bars: it takes the mouse, the finger and the arrows */}
        <input
          type="range"
          aria-label={t('chat.position')}
          aria-valuetext={toTime(at)}
          min={0}
          max={seconds}
          step={seconds > 10 ? 1 : 0.1}
          value={at}
          onChange={(event) => move(event.target.valueAsNumber)}
          className="absolute inset-0 w-full cursor-pointer opacity-0"
        />
      </span>
      <span className="shrink-0 text-xs tabular-nums">{toTime(isPlaying || at > 0 ? at : seconds)}</span>
    </div>
  );
}
