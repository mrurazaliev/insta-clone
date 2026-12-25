'use client';

import Link from 'next/link';
import { Comments } from '@/features/reactions/components/comments';
import { errorData } from '@/shared/api/api-error';
import { useT } from '@/shared/lib/i18n/use-t';
import { buttonVariants } from '@/shared/ui/button';
import { LoadState } from '@/shared/ui/load-state';
import { Message } from '@/shared/ui/message';
import { useGetPostQuery } from '../api';
import { PostCard } from './post-card';

// The page of one post.
export function PostScreen({ id }: { id: string }) {
  const t = useT();
  const request = useGetPostQuery(id);

  // never said why: there is no such post, it was deleted, or this person may not see it (005-AC54)
  if (errorData(request.error).code === 'not_found') {
    return (
      <Message text={t('post.unavailable')}>
        <Link href="/" className={buttonVariants()}>
          {t('action.home')}
        </Link>
      </Message>
    );
  }

  return (
    <LoadState request={request}>
      {(post) => (
        <div className="md:py-6">
          <PostCard post={post} near="seen" />
          <Comments post={post} />
        </div>
      )}
    </LoadState>
  );
}
