'use client';

import { Clapperboard, Images } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import type { GridPost } from '../api';

type Props = { post: GridPost; username: string; renew: () => PromiseLike<unknown> };

export function GridPhoto({ post, username, renew }: Props) {
  const t = useT();
  const [link, setLink] = useState<'first' | 'renewing' | 'renewed'>('first');

  // an expired link is asked for again, but only once
  const renewLink = async () => {
    if (link !== 'first') return;
    setLink('renewing');
    await renew();
    setLink('renewed');
  };

  return (
    <Link href={`/p/${post.id}`} prefetch={false} className="relative block aspect-square overflow-hidden bg-muted">
      {link !== 'renewing' && (
        // eslint-disable-next-line @next/next/no-img-element -- a private link that changes: Next.js cannot prepare it
        <img
          src={post.photo}
          alt={post.alt || (post.isVideo ? t('story.video', { username }) : t('post.photo', { n: 1, total: post.photos, username }))}
          loading="lazy"
          onError={() => void renewLink()}
          className="size-full object-cover"
        />
      )}
      {post.isVideo && <Clapperboard aria-hidden className="absolute top-2 right-2 size-5 text-white drop-shadow" />}
      {/* the corner has a place for one sign */}
      {post.photos > 1 && !post.isVideo && <Images aria-hidden className="absolute top-2 right-2 size-5 text-white drop-shadow" />}
    </Link>
  );
}