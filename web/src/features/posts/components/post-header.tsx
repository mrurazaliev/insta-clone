import Link from 'next/link';
import { Avatar } from '@/shared/ui/avatar';
import type { Post } from '../api';
import { PostOptions } from './post-options';

// The author of a post and «…» on one's own; `children` stand between them.
export function PostHeader({ post, className, children }: { post: Post; className?: string; children?: React.ReactNode }) {
  return (
    <header className={className}>
      <div className="flex min-h-12 items-center gap-2 pr-1 pl-3">
        <h2 className="min-w-0 text-sm font-semibold">
          <Link href={`/${post.author}`} prefetch={false} className="flex items-center gap-2 rounded-sm hover:underline">
            <Avatar username={post.author} link={post.authorAvatar} className="size-8" />
            <span className="truncate">{post.author}</span>
          </Link>
        </h2>
        {children}
        {post.own && (
          <div className="ml-auto">
            <PostOptions post={post} />
          </div>
        )}
      </div>
    </header>
  );
}
