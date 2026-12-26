'use client';

import { Images } from 'lucide-react';
import { useMemo } from 'react';
import { useGetArchivePostsInfiniteQuery } from '../api';
import { PictureGrid } from './picture-grid';

export function PostsGrid({ onOpen }: { onOpen: (id: string) => void }) {
  const list = useGetArchivePostsInfiniteQuery();
  const posts = useMemo(() => list.data?.pages.flatMap((part) => part.posts) ?? [], [list.data]);
  return (
    <PictureGrid
      items={posts}
      list={list}
      picture={(post) => post.picture}
      onOpen={onOpen}
      extra={(post) => post.photos > 1 && <Images aria-hidden className="absolute top-2 right-2 size-5 text-white drop-shadow" />}
    />
  );
}
