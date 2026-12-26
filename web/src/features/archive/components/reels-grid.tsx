'use client';

import { useMemo } from 'react';
import { useGetArchiveReelsInfiniteQuery } from '../api';
import { PictureGrid } from './picture-grid';

export function ReelsGrid({ onOpen }: { onOpen: (id: string) => void }) {
  const list = useGetArchiveReelsInfiniteQuery();
  const reels = useMemo(() => list.data?.pages.flatMap((part) => part.reels) ?? [], [list.data]);
  return <PictureGrid items={reels} list={list} picture={(reel) => reel.picture} onOpen={onOpen} />;
}
