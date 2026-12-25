'use client';

import { errorData } from '@/shared/api/api-error';
import { useT } from '@/shared/lib/i18n/use-t';
import { EmptyState } from '@/shared/ui/empty-state';
import { LoadState } from '@/shared/ui/load-state';
import { MessageForm, type LeaveHandle } from './message-form';
import { Messages } from './messages';
import { useChat } from './use-chat';

type Props = {
  username: string;
  // with it the chat stands in a window: only what closes the window asks about an unsent text
  leaveRef?: React.Ref<LeaveHandle>;
  // above the messages, with the username as its owner wrote it
  header?: (username: string) => React.ReactNode;
};

// A chat with one person. It fills the column it stands in.
export function Chat({ username, leaveRef, header }: Props) {
  const t = useT();
  const { request, older, loadOlder, add } = useChat(username);

  // nobody has such a name, or it is one's own
  if (errorData(request.error).code === 'not_found') {
    return <EmptyState text={t('error.notFound')} action={t('action.home')} href="/" />;
  }

  return (
    <LoadState request={request}>
      {(chat) => (
        <>
          {header?.(chat.username)}
          <Messages chat={chat} older={older} onOlder={loadOlder} />
          <MessageForm chat={chat} leaveRef={leaveRef} onSent={add} />
        </>
      )}
    </LoadState>
  );
}
