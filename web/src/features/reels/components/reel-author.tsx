'use client';

import Link from 'next/link';
import type { Post } from '@/features/posts/api';
import { PostCaption } from '@/features/posts/components/post-caption';
import { PostMarks } from '@/features/posts/components/post-marks';
import { useGetProfileQuery } from '@/features/profile/api';
import { FollowButton } from '@/features/profile/components/follow-button';
import { Avatar } from '@/shared/ui/avatar';

// Whose Reel it is and what is written about it.
export function ReelAuthor({ post, mayFollow }: { post: Post; mayFollow: boolean }) {
  return (
    <div className="flex flex-col gap-2 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="min-w-0 font-semibold">
          <Link
            href={`/${post.author}`}
            prefetch={false}
            className="flex min-h-11 items-center gap-2 rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-white"
          >
            <Avatar username={post.author} link={post.authorAvatar} className="size-9" />
            <span className="truncate">{post.author}</span>
          </Link>
        </h2>
        {mayFollow && <FollowAuthor username={post.author} />}
      </div>
      {post.caption && (
        <div className="max-h-[30dvh] overflow-y-auto">
          <PostCaption text={post.caption} folded />
        </div>
      )}
      <p className="flex flex-wrap gap-x-3 text-xs empty:hidden">
        <PostMarks post={post} />
      </p>
    </div>
  );
}

// Nothing for those I follow already, and until that is known.
function FollowAuthor({ username }: { username: string }) {
  const { data } = useGetProfileQuery(username);
  return data && !data.followed && <FollowButton profile={data} className="[&_button]:h-11 md:[&_button]:h-9" />;
}
