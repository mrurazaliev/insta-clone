'use client';

import { useMemo } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useGetArchiveStoriesInfiniteQuery } from '../api';
import { PictureGrid } from './picture-grid';

export function StoriesGrid({ onOpen }: { onOpen: (id: string) => void }) {
  const t = useT();
  const list = useGetArchiveStoriesInfiniteQuery();
  const stories = useMemo(() => list.data?.pages.flatMap((part) => part.stories) ?? [], [list.data]);
  return (
    <PictureGrid
      items={stories}
      list={list}
      picture={(story) => story.picture}
      onOpen={onOpen}
      label={(story) => t(story.kind === 'video' ? 'archive.video' : 'archive.photo')}
    />
  );
}
