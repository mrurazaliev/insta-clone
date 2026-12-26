import { Mic, MicOff, PhoneOff, Video, VideoOff, X, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { toTime } from '@/shared/lib/to-time';
import { cn } from '@/shared/lib/utils';
import { Avatar } from '@/shared/ui/avatar';
import { Button, type ButtonProps } from '@/shared/ui/button';
import { WakingMessage } from '@/shared/ui/waking-message';
import { CallProblem } from './call-problem';
import type { CallView, useCall } from './use-call';

type Props = Pick<ReturnType<typeof useCall>, 'leave' | 'turn' | 'waking'> & {
  view: CallView;
  hangUp: React.RefObject<HTMLButtonElement | null>;
};

// The call that this person makes or has answered. The page below it works as always.
export function CallWindow({ view, leave, turn, waking, hangUp }: Props) {
  const t = useT();
  const { stage, peer, video, local, remote, since, isMuted, isCameraOff } = view;
  const hasPicture = video && stage !== 'ended';

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    hangUp.current?.focus();
    return () => {
      if (opener !== document.body && opener?.checkVisibility()) opener.focus();
      else document.querySelector('main')?.focus();
    };
  }, [hangUp]);

  return (
    <section
      aria-label={t(video ? 'call.video' : 'call.voice')}
      // an open dialog turns the mouse off for the rest of the page
      className={cn(
        'pointer-events-auto fixed top-2 left-1/2 z-50 flex max-h-[calc(100dvh-1rem)] -translate-x-1/2 flex-col items-center gap-3 rounded-2xl border bg-popover p-3 text-popover-foreground shadow-lg',
        hasPicture ? 'w-[min(40rem,calc(100vw-1rem))]' : 'w-[min(22rem,calc(100vw-1rem))]',
      )}
    >
      <div className="flex max-w-full items-center gap-3">
        <Avatar username={peer.username} link={peer.avatar} className="size-10 shrink-0" />
        <div className="flex min-w-0 flex-col">
          <h2 className="truncate font-semibold">{peer.name || peer.username}</h2>
          {stage === 'calling' && <p role="status">{t('call.calling')}</p>}
          {stage === 'connecting' && <p role="status">{t('call.connecting')}</p>}
          {stage === 'talking' && <Duration since={since!} />}
        </div>
      </div>
      {hasPicture && (
        <div className="relative aspect-4/3 max-h-[60dvh] min-h-0 w-full overflow-hidden rounded-xl bg-black">
          {remote && <Picture stream={remote} label={t('call.their', { username: peer.username })} className="size-full object-contain" />}
          {local && <Picture stream={local} label={t('call.mine')} muted className="absolute right-2 bottom-2 w-1/4 -scale-x-100 rounded-lg" />}
        </div>
      )}
      {!video && remote && <Sound stream={remote} />}
      <CallProblem view={view} />
      {waking && <WakingMessage className="text-sm" />}
      <div className="flex gap-3">
        {local && (
          <RoundButton
            icon={isMuted ? MicOff : Mic}
            label={t(isMuted ? 'call.unmute' : 'call.mute')}
            onClick={() => turn('audio', !isMuted)}
          />
        )}
        {local && video && (
          <RoundButton
            icon={isCameraOff ? VideoOff : Video}
            label={t(isCameraOff ? 'call.cameraOn' : 'call.cameraOff')}
            onClick={() => turn('video', !isCameraOff)}
          />
        )}
        {stage === 'ended' ? (
          <RoundButton key="close" ref={hangUp} autoFocus icon={X} label={t('action.close')} onClick={leave} />
        ) : (
          <RoundButton
            key="hangUp"
            ref={hangUp}
            icon={PhoneOff}
            label={t('call.hangUp')}
            onClick={leave}
            className="bg-danger text-background hover:bg-danger"
          />
        )}
      </div>
    </section>
  );
}

function RoundButton({ icon: Icon, label, className, ...props }: ButtonProps & { icon: LucideIcon; label: string }) {
  return (
    <Button variant="ghost" aria-label={label} title={label} className={cn('size-12 rounded-full bg-muted p-0', className)} {...props}>
      <Icon aria-hidden className="size-5" />
    </Button>
  );
}

function Picture({ stream, label, ...props }: { stream: MediaStream; label: string; muted?: boolean; className: string }) {
  const element = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    element.current!.srcObject = stream;
  }, [stream]);
  return <video ref={element} autoPlay playsInline aria-label={label} {...props} />;
}

function Sound({ stream }: { stream: MediaStream }) {
  const element = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    element.current!.srcObject = stream;
  }, [stream]);
  return <audio ref={element} autoPlay />;
}

function Duration({ since }: { since: number }) {
  const [now, setNow] = useState(since);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <p role="timer" className="tabular-nums">
      {toTime((now - since) / 1000)}
    </p>
  );
}
