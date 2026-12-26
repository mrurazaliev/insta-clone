'use client';

import { useCallback, useState } from 'react';
import { errorData } from '@/shared/api/api-error';
import { useT } from '@/shared/lib/i18n/use-t';
import { EmptyState } from '@/shared/ui/empty-state';
import { LoadState } from '@/shared/ui/load-state';
import type { Chat as ChatData } from '../api';
import { dropMessage } from '../merge-changes';
import { MessageForm, type LeaveHandle } from './message-form';
import { Messages } from './messages';
import { RequestForm } from './request-form';
import { useChat } from './use-chat';

type Props = {
  username: string;
  // with it the chat stands in a window: only what closes the window asks about an unsent text
  leaveRef?: React.Ref<LeaveHandle>;
  // above the messages
  header?: (chat: ChatData) => React.ReactNode;
  onDeclined: () => void;
};

// A chat with one person. It fills the column it stands in.
export function Chat({ username, leaveRef, header, onDeclined }: Props) {
  const t = useT();
  const { request, older, loadOlder, catchUp, add, change } = useChat(username);
  const [hasGone, setHasGone] = useState(false);
  const [wasRequest, setWasRequest] = useState(false);

  // someone has deleted the message before the reaction came
  const drop = useCallback(
    (id: string) => {
      change((chat) => dropMessage(chat, id));
      setHasGone(true);
    },
    [change],
  );

  // nobody has such a name, or it is one's own
  if (errorData(request.error).code === 'not_found') {
    return <EmptyState text={t('error.notFound')} action={t('action.home')} href="/" />;
  }

  return (
    <LoadState request={request}>
      {(chat) => (
        <>
          {header?.(chat)}
          <Messages chat={chat} older={older} onOlder={loadOlder} changeChat={change} onGone={drop} />
          {hasGone && (
            <p role="alert" className="shrink-0 py-2 text-center text-sm">
              {t('chat.deleted')}
            </p>
          )}
          {chat.request === 'waiting' ? (
            <RequestForm
              chat={chat}
              onAnswered={() => {
                setWasRequest(true);
                return catchUp();
              }}
              onDeclined={onDeclined}
            />
          ) : (
            <MessageForm
              chat={chat}
              leaveRef={leaveRef}
              takesFocus={wasRequest || (chat.messages.length === 0 && window.matchMedia('(min-width: 1024px)').matches)}
              onSent={(message) => {
                setHasGone(false);
                add(message);
              }}
            />
          )}
        </>
      )}
    </LoadState>
  );
}
