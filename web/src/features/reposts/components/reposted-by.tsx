'use client';

import { Repeat2 } from 'lucide-react';
import Link from 'next/link';
import type { Post } from '@/features/posts/api';
import { useT } from '@/shared/lib/i18n/use-t';

// The line above a publication that stands in the feed because somebody I follow has reposted it.
export function RepostedBy({ username, others }: NonNullable<Post['repostedBy']>) {
  const t = useT();

  return (
    <p className="flex items-center gap-1 px-3 pt-2 text-sm text-muted-foreground">
      <Repeat2 aria-hidden className="size-4 shrink-0" />
      <span className="min-w-0 break-words">
        {t('repost.by')}{' '}
        <Link href={`/${username}`} prefetch={false} className="rounded-sm font-semibold hover:underline">
          {username}
        </Link>
        {others > 0 && ` ${t('repost.others', { n: others })}`}
      </span>
    </p>
  );
}
