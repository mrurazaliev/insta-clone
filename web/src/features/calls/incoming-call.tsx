import { Phone, PhoneOff, Video } from 'lucide-react';
import { AlertDialog } from 'radix-ui';
import { useT } from '@/shared/lib/i18n/use-t';
import { Avatar } from '@/shared/ui/avatar';
import { Button } from '@/shared/ui/button';
import { useReturnFocus } from '@/shared/ui/use-return-focus';
import { WakingMessage } from '@/shared/ui/waking-message';
import { CallProblem } from './call-problem';
import type { CallView, useCall } from './use-call';

type Props = Pick<ReturnType<typeof useCall>, 'answer' | 'leave' | 'waking' | 'isSending'> & {
  view: CallView;
  // in the window of the conversation, when it was answered
  nextFocus: React.RefObject<HTMLButtonElement | null>;
};

// Somebody calls: above everything, on every page.
export function IncomingCall({ view, answer, leave, waking, isSending, nextFocus }: Props) {
  const t = useT();
  const { onOpenAutoFocus, onCloseAutoFocus } = useReturnFocus();
  const { peer, video } = view;
  const AnswerIcon = video ? Video : Phone;

  return (
    <AlertDialog.Root open>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-50 bg-black/60" />
        <AlertDialog.Content
          aria-describedby={undefined}
          // a key that was being typed must not answer or decline
          onOpenAutoFocus={(event) => {
            onOpenAutoFocus();
            event.preventDefault();
            (event.currentTarget as HTMLElement).focus();
          }}
          onCloseAutoFocus={(event) => {
            onCloseAutoFocus(event);
            nextFocus.current?.focus();
          }}
          className="fixed top-1/2 left-1/2 z-50 flex w-[min(22rem,calc(100vw-2rem))] -translate-1/2 flex-col items-center gap-4 rounded-2xl bg-popover p-6 text-popover-foreground shadow-lg outline-none"
        >
          <Avatar username={peer.username} link={peer.avatar} className="size-20" />
          <AlertDialog.Title className="text-center font-semibold wrap-anywhere">
            {t(video ? 'call.incomingVideo' : 'call.incoming', { username: peer.username })}
          </AlertDialog.Title>
          <CallProblem view={view} />
          {waking && <WakingMessage className="text-sm" />}
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="ghost" onClick={leave}>
              <PhoneOff aria-hidden className="size-5 text-danger" />
              {t('call.decline')}
            </Button>
            <Button onClick={answer} disabled={isSending} aria-busy={isSending}>
              <AnswerIcon aria-hidden className="size-5" />
              {t('call.answer')}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
