'use client';

import { Mic, MicOff, PhoneOff, Video, VideoOff, X, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useWaking } from '@/shared/lib/use-waking';
import { cn } from '@/shared/lib/utils';
import { Avatar } from '@/shared/ui/avatar';
import { Button } from '@/shared/ui/button';
import { WakingMessage } from '@/shared/ui/waking-message';
import type { CallActions, Talk } from './use-call';

const stages = { preparing: 'loading', calling: 'call.calling', connecting: 'call.connecting' } as const;

// The conversation, or how it ended. It is not modal: the site works below it.
export function CallWindow({ talk, control }: { talk: Talk; control: CallActions }) {
  const t = useT();
  const { peer, video, stage, note, since, mic, camera, local, remote } = talk;
  const waking = useWaking(stage === 'preparing');
  const isOver = stage === 'over';
  const showsVideo = video && !isOver;
  const element = useFocusWhileOpen();

  return (
    <section
      ref={element}
      tabIndex={-1}
      aria-label={t(video ? 'call.video' : 'call.voice')}
      className={cn(
        // a window of the site that is open takes the clicks away from everything outside of it
        'pointer-events-auto fixed top-2 right-2 z-60 flex max-h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] flex-col gap-3 overflow-y-auto rounded-2xl border bg-popover p-3 text-popover-foreground shadow-lg outline-none',
        showsVideo ? 'max-w-md' : 'max-w-80',
      )}
    >
      <div className="flex items-center gap-3">
        <Avatar username={peer.username} link={peer.avatar} className="size-11" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{peer.name || peer.username}</p>
          {/* what is said aloud is the stage, not every second of the time */}
          <p role="status" className="text-sm wrap-anywhere text-muted-foreground">
            {!waking && (isOver ? note && t(note) : stage !== 'talking' && t(stages[stage]))}
          </p>
          {stage === 'talking' && since && <TalkTime since={since} />}
        </div>
      </div>

      {waking && <WakingMessage className="text-sm" />}
      {showsVideo && (
        <div className="relative aspect-4/3 min-h-0 overflow-hidden rounded-lg bg-black">
          {remote && <Picture stream={remote} className="size-full object-contain" />}
          {local && <Picture stream={local} muted className="absolute right-2 bottom-2 w-1/4 -scale-x-100 rounded-md bg-black" />}
        </div>
      )}
      {!video && remote && <Sound stream={remote} />}

      <div className="flex justify-center gap-2">
        {isOver ? (
          <RoundButton icon={X} label={t('action.close')} onClick={control.leave} />
        ) : (
          <>
            {local && (
              <RoundButton icon={mic ? Mic : MicOff} label={t(mic ? 'call.mute' : 'call.unmute')} onClick={() => control.turn('mic')} />
            )}
            {local && video && (
              <RoundButton
                icon={camera ? Video : VideoOff}
                label={t(camera ? 'call.cameraOff' : 'call.cameraOn')}
                onClick={() => control.turn('camera')}
              />
            )}
            <RoundButton icon={PhoneOff} label={t('call.hangUp')} onClick={control.leave} className="text-danger" />
          </>
        )}
      </div>
    </section>
  );
}

// The keyboard is at the buttons of the call at once, and returns to where it was.
function useFocusWhileOpen() {
  const element = useRef<HTMLElement>(null);

  useEffect(() => {
    const opened = element.current;
    const before = document.activeElement;
    opened?.focus();
    return () => {
      const isLost = document.activeElement === document.body || opened?.contains(document.activeElement);
      if (isLost && before instanceof HTMLElement && before.isConnected) before.focus();
    };
  }, []);

  return element;
}

function TalkTime({ since }: { since: number }) {
  const [now, setNow] = useState(since);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const seconds = Math.max(0, Math.floor((now - since) / 1000));
  const time = [Math.floor(seconds / 60), String(seconds % 60).padStart(2, '0')].join(':');
  return <p className="text-sm text-muted-foreground tabular-nums">{time}</p>;
}

function useStream<T extends HTMLMediaElement>(stream: MediaStream) {
  const element = useRef<T>(null);
  useEffect(() => {
    if (element.current) element.current.srcObject = stream;
  }, [stream]);
  return element;
}

function Picture({ stream, muted, className }: { stream: MediaStream; muted?: boolean; className: string }) {
  const element = useStream<HTMLVideoElement>(stream);
  return <video ref={element} autoPlay playsInline muted={muted} className={className} />;
}

function Sound({ stream }: { stream: MediaStream }) {
  const element = useStream<HTMLAudioElement>(stream);
  return <audio ref={element} autoPlay />;
}

function RoundButton({ icon: Icon, label, className, onClick }: { icon: LucideIcon; label: string; className?: string; onClick: () => void }) {
  return (
    <Button variant="ghost" aria-label={label} title={label} onClick={onClick} className={cn('size-11 rounded-full bg-muted px-0', className)}>
      <Icon aria-hidden className="size-5" />
    </Button>
  );
}
