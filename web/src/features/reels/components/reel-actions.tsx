'use client';

import { MessageCircle, Send } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import type { Post } from '@/features/posts/api';
import { PostOptions } from '@/features/posts/components/post-options';
import { LikeButton } from '@/features/reactions/components/like-button';
import { RepostButton } from '@/features/reposts/components/repost-button';
import { SaveButton } from '@/features/saved/components/save-button';
import { useBetweenFeatures } from '@/shared/lib/between-features';
import { useT } from '@/shared/lib/i18n/use-t';
import { Avatar } from '@/shared/ui/avatar';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';

// The column of buttons at the right of a Reel, with the numbers under them.
export function ReelActions({ post, onComments }: { post: Post; onComments: () => void }) {
  const t = useT();
  const { sendPost } = useBetweenFeatures();
  const [error, setError] = useState<unknown>();
  const comments = t('comment.count', { n: post.comments });

  return (
    <div className="relative flex flex-col items-center gap-3 text-xs tabular-nums max-md:drop-shadow-[0_0_2px_black] [&_button]:mx-0 [&_button]:size-11">
      <Cell>
        <LikeButton post={post} onError={setError} />
        <span aria-hidden>{post.likes}</span>
        <span className="sr-only">{t('story.likes', { n: post.likes })}</span>
      </Cell>
      <Cell>
        <Button variant="ghost" size="icon" aria-label={comments} title={comments} onClick={onComments}>
          <MessageCircle aria-hidden className="size-6" />
        </Button>
        <span aria-hidden>{post.comments}</span>
      </Cell>
      <Cell>
        <RepostButton post={post} onError={setError} />
      </Cell>
      <Button variant="ghost" size="icon" aria-label={t('chat.sendPost')} title={t('chat.sendPost')} onClick={() => sendPost(post.id)}>
        <Send aria-hidden className="size-6" />
      </Button>
      <SaveButton post={post} onError={setError} />
      <PostOptions post={post} />
      {/* the name of the author is a link already */}
      <Link href={`/${post.author}`} prefetch={false} tabIndex={-1} aria-hidden className="max-md:hidden">
        <Avatar username={post.author} link={post.authorAvatar} className="size-7 rounded-md" />
      </Link>
      {!!error && (
        <div className="absolute right-0 bottom-full mb-2 w-48 rounded-lg bg-black/80 p-2 text-sm">
          <ChangeError error={error} failed="error.send" gone="post.unavailable" />
        </div>
      )}
    </div>
  );
}

// a button and its number, whose own margin is for a row
const Cell = ({ children }: { children: React.ReactNode }) => <div className="flex flex-col items-center [&>span]:mr-0">{children}</div>;
