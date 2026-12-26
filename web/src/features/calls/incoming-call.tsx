'use client';

import { Phone, PhoneOff, Video } from 'lucide-react';
import { Dialog as Primitive } from 'radix-ui';
import { useT } from '@/shared/lib/i18n/use-t';
import { useWaking } from '@/shared/lib/use-waking';
import { Avatar } from '@/shared/ui/avatar';
import { Button } from '@/shared/ui/button';
import { useReturnFocus } from '@/shared/ui/use-return-focus';
import { WakingMessage } from '@/shared/ui/waking-message';
import type { CallActions, Incoming } from './use-call';

// A call that rings, above everything else that is open. Only its buttons close it.
export function IncomingCall({ call: { peer, video, busy, note }, control }: { call: Incoming; control: CallActions }) {
  const t = useT();
  const waking = useWaking(busy);
  const { onOpenAutoFocus, onCloseAutoFocus } = useReturnFocus();
  const stay = (event: Event) => event.preventDefault();

  return (
    <Primitive.Root open>
      <Primitive.Portal>
        <Primitive.Overlay className="fixed inset-0 z-70 bg-black/60" />
        <Primitive.Content
          aria-describedby={undefined}
          // the focus is on the window, not on a button: whoever is typing must not answer by accident
          onOpenAutoFocus={(event) => {
            onOpenAutoFocus();
            event.preventDefault();
            (event.currentTarget as HTMLElement).focus();
          }}
          onCloseAutoFocus={(event) => {
            // the window of the conversation has taken it
            if (document.activeElement !== document.body) event.preventDefault();
            else onCloseAutoFocus(event);
          }}
          onEscapeKeyDown={stay}
          onInteractOutside={stay}
          className="fixed top-1/2 left-1/2 z-70 flex max-h-[92dvh] w-[min(22rem,calc(100vw-2rem))] -translate-1/2 flex-col items-center gap-4 overflow-y-auto rounded-xl bg-popover p-6 text-center text-popover-foreground shadow-lg outline-none"
        >
          <Avatar username={peer.username} link={peer.avatar} className="size-20" />
          <Primitive.Title className="font-semibold wrap-anywhere">
            {t(video ? 'call.incomingVideo' : 'call.incoming', { name: peer.name || peer.username, username: peer.username })}
          </Primitive.Title>
          {waking && <WakingMessage className="text-sm" />}
          {note && (
            <p role="alert" className="text-sm text-danger">
              {t(note)}
            </p>
          )}
          <div className="flex flex-wrap justify-center gap-3">
            <Button variant="ghost" onClick={control.decline}>
              <PhoneOff aria-hidden className="size-5" />
              {t('call.decline')}
            </Button>
            <Button disabled={busy} onClick={() => void control.answer()}>
              {video ? <Video aria-hidden className="size-5" /> : <Phone aria-hidden className="size-5" />}
              {t('call.answer')}
            </Button>
          </div>
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
