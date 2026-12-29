'use client';

import { Trash2 } from 'lucide-react';
import { useEffect, useEffectEvent, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { useLocale, useT } from '@/shared/lib/i18n/use-t';
import { timeAgo } from '@/shared/lib/time-ago';
import { useAppDispatch } from '@/shared/store/hooks';
import { Avatar } from '@/shared/ui/avatar';
import { Button } from '@/shared/ui/button';
import { hideComment, showNewComment, useGetCommentsInfiniteQuery, type Comment, type Story } from '../api';
import { CommentForm } from './comment-form';
import { DeleteComment } from './delete-comment';
import { Panel, PanelList, type PanelHandle } from './panel';

type Props = {
  ref?: React.Ref<PanelHandle>;
  story: Pick<Story, 'id' | 'comments'>;
  // in the archive and in Highlights: nothing is added or deleted (016-AC33)
  readOnly?: boolean;
  // the list knows a newer number than the Story
  onCount?: (comments: number) => void;
  onClose: () => void;
};

// The comments of the open Story, the newest first, and the field for a new one.
export function Comments({ ref, story, readOnly, onCount, onClose }: Props) {
  const t = useT();
  const dispatch = useAppDispatch();
  const request = useGetCommentsInfiniteQuery(story.id);
  const { data } = request;
  const comments = useMemo(() => data?.pages.flatMap((part) => part.comments) ?? [], [data]);
  const count = data?.pages.at(-1)?.count;
  const list = useRef<HTMLDivElement>(null);
  const form = useRef<PanelHandle>(null);
  const question = useRef<PanelHandle>(null);
  // the comment that the person is asked about
  const [chosenId, setChosenId] = useState<string>();

  const tellCount = useEffectEvent((known: number) => onCount?.(known));
  useEffect(() => {
    if (count !== undefined) tellCount(count);
  }, [count]);

  const tryClose = () => {
    if (!chosenId) return form.current?.tryClose() ?? true;
    // the question goes first, the panel stays
    if (question.current?.tryClose()) setChosenId(undefined);
    return false;
  };
  useImperativeHandle(ref, () => ({ tryClose }));

  return (
    <Panel title={t('comment.count', { n: count ?? story.comments })} onClose={() => tryClose() && onClose()}>
      <div ref={list} tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto outline-none">
        <PanelList request={request} items={comments} empty={t('comment.none')}>
          {(comment) => <CommentItem key={comment.id} comment={comment} onDelete={readOnly ? undefined : () => setChosenId(comment.id)} />}
        </PanelList>
      </div>
      {!readOnly && (
        <CommentForm ref={form} storyId={story.id} onSent={(comment) => dispatch(showNewComment(story.id, comment))} onDiscard={onClose} />
      )}
      {chosenId && (
        <DeleteComment
          ref={question}
          storyId={story.id}
          id={chosenId}
          onClose={() => setChosenId(undefined)}
          onGone={() => {
            setChosenId(undefined);
            dispatch(hideComment(story.id, chosenId));
            // the button that asked is gone; the question lets the focus out once it has closed
            setTimeout(() => list.current?.focus());
          }}
        />
      )}
    </Panel>
  );
}

function CommentItem({ comment: { author, authorAvatar, text, createdAt, mayDelete }, onDelete }: { comment: Comment; onDelete?: () => void }) {
  const t = useT();
  const [locale] = useLocale();
  const [now] = useState(() => new Date());
  const date = new Date(createdAt);

  return (
    <li className="flex items-start gap-2 py-2 pr-2 pl-4 text-sm">
      <Avatar username={author} link={authorAvatar} letter className="mt-1 size-8 font-semibold" />
      <div className="min-w-0 flex-1 py-1">
        <div className="flex gap-2">
          <span className="truncate font-semibold">{author}</span>
          <time dateTime={createdAt} title={date.toLocaleString(locale)} className="shrink-0 text-muted-foreground">
            {timeAgo(date, now, locale)}
          </time>
        </div>
        <p className="wrap-anywhere whitespace-pre-wrap">{text}</p>
      </div>
      {mayDelete && onDelete && (
        <Button variant="ghost" size="icon" aria-label={t('comment.delete')} title={t('comment.delete')} onClick={onDelete} className="shrink-0">
          <Trash2 aria-hidden className="size-4" />
        </Button>
      )}
    </li>
  );
}
