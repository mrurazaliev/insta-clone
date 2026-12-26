'use client';

import { useT } from '@/shared/lib/i18n/use-t';
import type { Post } from '../api';

// What everybody should know about a post: it was changed after publishing, or AI has made it.
export function PostMarks({ post }: { post: Post }) {
  const t = useT();

  return (
    <>
      {post.isEdited && <span>{t('post.edited')}</span>}
      {post.isAi && <span>{t('post.ai')}</span>}
    </>
  );
}
