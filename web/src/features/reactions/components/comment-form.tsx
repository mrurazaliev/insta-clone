'use client';

import { X } from 'lucide-react';
import { useId, useRef, useState, type RefObject } from 'react';
import { EmojiPicker } from '@/features/posts/components/emoji-picker';
import { useGetProfileQuery } from '@/features/profile/api';
import { useChange } from '@/shared/api/use-change';
import { useT } from '@/shared/lib/i18n/use-t';
import { sendOnEnter } from '@/shared/lib/send-on-enter';
import { cleanText, isTooLong } from '@/shared/lib/text-rules';
import { cn } from '@/shared/lib/utils';
import { useLeaveQuestion } from '@/shared/lib/use-leave-question';
import { Avatar } from '@/shared/ui/avatar';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { Confirm } from '@/shared/ui/confirm';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useCreatePostCommentMutation, type Comment } from '../api';

type Props = {
  postId: string;
  field: RefObject<HTMLTextAreaElement | null>;
  // the comment that is being answered
  answered?: Comment;
  onCancelAnswer: () => void;
  onSent: (comment: Comment) => void;
  // a round field with my avatar and the emoji, where the panel ends
  inPanel?: boolean;
};

const mention = (comment?: Comment) => (comment ? `@${comment.author} ` : '');
const withoutMention = (text: string, comment?: Comment) => (text.startsWith(mention(comment)) ? text.slice(mention(comment).length) : text);

// The field for a new comment. The text stays in it until the server has saved it.
export function CommentForm({ postId, field, answered, onCancelAnswer, onSent, inPanel }: Props) {
  const t = useT();
  const id = useId();
  const [createComment] = useCreatePostCommentMutation();
  const { run, state, waking } = useChange();
  // by text and the comment it answers: when an answer was lost, the same text again does not make a second comment (006-AC9)
  const requestIds = useRef(new Map<string, string>());
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<unknown>();

  // another one is answered now: the text begins with that name, the rest stays
  const [mentioned, setMentioned] = useState(answered);
  if (answered !== mentioned) {
    setMentioned(answered);
    setTyped(mention(answered) + withoutMention(typed, mentioned));
  }

  const text = cleanText(typed);
  const { isAsking, stay, leave } = useLeaveQuestion(!!cleanText(withoutMention(typed, answered)), { holdsPage: true });
  const tooLong = isTooLong(typed);
  const isIdle = state === 'idle';
  const maySend = !!text && !tooLong && isIdle;

  // in the place where the person has stopped writing
  const insert = (emoji: string) => {
    const element = field.current!;
    element.setRangeText(emoji, element.selectionStart, element.selectionEnd, 'end');
    setTyped(element.value);
  };

  const send = async () => {
    if (!maySend) return;
    setError(undefined);
    const answerTo = answered?.id;
    const sending = `${answerTo} ${text}`;
    const requestId = requestIds.current.get(sending) ?? crypto.randomUUID();
    requestIds.current.set(sending, requestId);

    const result = await run(() => createComment({ postId, requestId, text, answerTo }));
    if (!result) return;
    setError(result.error);
    if (!result.data) return;
    // the same words sent once more are another comment
    requestIds.current.delete(sending);
    setTyped('');
    field.current?.focus();
    onSent(result.data);
  };

  return (
    <div
      className={cn(
        'fixed inset-x-0 bottom-(--below-field,0px) z-10 flex shrink-0 flex-col gap-2 border-t bg-background px-3 py-2 md:static md:order-2',
        inPanel && 'static border-t-0 bg-transparent px-4 py-3',
      )}
    >
      {answered && (
        <div className="flex items-center justify-between gap-2 pl-2 text-sm text-muted-foreground">
          <span className="truncate">{t('comment.answering', { name: answered.author })}</span>
          <Button variant="ghost" size="icon" disabled={!isIdle} aria-label={t('comment.cancelAnswer')} title={t('comment.cancelAnswer')} onClick={onCancelAnswer}>
            <X aria-hidden className="size-4" />
          </Button>
        </div>
      )}
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
        className="flex items-end gap-2"
      >
        {inPanel && <MyAvatar />}
        <div className={cn('flex min-w-0 flex-1 items-end', inPanel && 'rounded-3xl border pr-1 pl-2 focus-within:ring-2 focus-within:ring-ring [&>button]:size-11')}>
          <textarea
            ref={field}
            aria-label={t('comment.field')}
            placeholder={t('comment.placeholder')}
            rows={1}
            enterKeyHint="send"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            onKeyDown={sendOnEnter}
            readOnly={!isIdle}
            aria-invalid={tooLong}
            aria-describedby={`${id}-error`}
            className={cn(
              'field-sizing-content max-h-28 min-w-0 flex-1 resize-none rounded-lg bg-transparent px-2 py-1.5 text-base outline-none placeholder:text-muted-foreground read-only:opacity-60 focus-visible:ring-2 focus-visible:ring-ring',
              inPanel && 'py-2.5 focus-visible:ring-0',
            )}
          />
          {inPanel && <EmojiPicker label={t('chat.emoji')} disabled={!isIdle} onPick={insert} onClosed={() => field.current?.focus()} />}
        </div>
        {/* in a panel it comes with the first letter */}
        {(!inPanel || text) && (
          <Button type="submit" variant="ghost" disabled={!maySend} className={cn('px-2', inPanel && 'h-11')}>
            {t('comment.publish')}
          </Button>
        )}
      </form>
      {tooLong && (
        <p id={`${id}-error`} className="text-sm text-danger">
          {t('comment.long')}
        </p>
      )}
      <ChangeError error={error} failed="error.send" gone="post.unavailable" />
      {waking && <WakingMessage className="text-sm" />}
      {isAsking && (
        <Confirm
          question={t('post.discard')}
          action={t('action.discard')}
          locked={state === 'sending'}
          onConfirm={() => {
            leave();
            setTyped('');
          }}
          onCancel={stay}
        />
      )}
    </div>
  );
}

function MyAvatar() {
  const { data } = useGetProfileQuery(undefined);
  return data && <Avatar username={data.username} link={data.avatar} className="mb-1 size-9" />;
}
