import { Send, Square, Trash2 } from 'lucide-react';
import { useEffect, useEffectEvent, useRef } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { toTime } from '@/shared/lib/to-time';
import { Button } from '@/shared/ui/button';
import type { useSendVoice } from './use-send-voice';
import { VoiceBubble } from './voice-bubble';

type Props = { voice: ReturnType<typeof useSendVoice>; onDelete: () => void };

// In place of the field: the recording that goes on, then the recording that can be listened to and sent.
export function VoiceForm({ voice: { recording, stop, state }, onDelete }: Props) {
  const t = useT();
  const element = useRef<HTMLDivElement>(null);
  const isIdle = state === 'idle';

  // the small window can be hidden with the chat in it, and an unseen microphone must not stay on
  const stopUnseen = useEffectEvent(stop);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry!.isIntersecting) stopUnseen();
    });
    observer.observe(element.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={element} className="flex min-h-12 items-center gap-2 rounded-3xl border p-1">
      <Button
        variant="ghost"
        size="icon"
        className="shrink-0 rounded-full"
        aria-label={t('chat.deleteRecording')}
        title={t('chat.deleteRecording')}
        disabled={!isIdle}
        onClick={onDelete}
      >
        <Trash2 aria-hidden className="size-5" />
      </Button>
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {recording.step === 'recording' && (
          <>
            <span aria-hidden className="size-2.5 shrink-0 animate-pulse rounded-full bg-danger motion-reduce:animate-none" />
            <span role="status" className="truncate">
              {t('chat.recording')}
            </span>
            <span className="tabular-nums">{toTime(recording.seconds)}</span>
          </>
        )}
        {recording.step === 'ready' && <VoiceBubble {...recording.voice} own={false} />}
      </div>
      {recording.step === 'recording' ? (
        <Button key="stop" autoFocus size="icon" className="shrink-0 rounded-full" aria-label={t('chat.stop')} title={t('chat.stop')} onClick={stop}>
          <Square aria-hidden className="size-4 fill-current" />
        </Button>
      ) : (
        <Button
          key="send"
          autoFocus
          type="submit"
          size="icon"
          className="shrink-0 rounded-full"
          aria-label={t('chat.send')}
          title={t('chat.send')}
          disabled={!isIdle}
          aria-busy={!isIdle}
        >
          <Send aria-hidden className="size-5" />
        </Button>
      )}
    </div>
  );
}
