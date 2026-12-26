'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useAppDispatch } from '@/shared/store/hooks';
import { chatsApi, type PostInChat as Post } from '../api';

// A post in a message: its first photo, the author and the beginning of the caption.
export function PostInChat({ messageId, post }: { messageId: string; post: Post | null }) {
  const t = useT();
  const dispatch = useAppDispatch();
  // a link works for 15 minutes; a new one is asked for once
  const [renewed, setRenewed] = useState<{ link?: string | null }>();

  if (!post) return <p className="rounded-2xl bg-muted px-3 py-2 text-muted-foreground">{t('chat.postUnavailable')}</p>;

  const renew = async () => {
    if (renewed) return;
    setRenewed({});
    const { data } = await dispatch(chatsApi.endpoints.getMessage.initiate(messageId, { forceRefetch: true, subscribe: false }));
    setRenewed({ link: data?.post?.photo });
  };
  const link = renewed ? renewed.link : post.photo;

  return (
    <Link
      href={`/p/${post.id}`}
      prefetch={false}
      className="flex w-56 max-w-full flex-col overflow-hidden rounded-2xl bg-muted text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="truncate px-3 py-2 font-semibold">{post.author}</span>
      {post.photo && (
        <span className="aspect-square w-full bg-border">
          {link && (
            // eslint-disable-next-line @next/next/no-img-element -- a private link that changes: Next.js cannot prepare it
            <img loading="lazy" src={link} alt="" draggable={false} onError={() => void renew()} className="size-full object-cover" />
          )}
        </span>
      )}
      {post.caption && (
        // the padding of a cut text would show a part of its next line
        <span className="px-3 py-2">
          <span className="line-clamp-2 wrap-anywhere">{post.caption}</span>
        </span>
      )}
    </Link>
  );
}
