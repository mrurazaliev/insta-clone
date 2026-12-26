'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { errorData } from '@/shared/api/api-error';
import { useGetAccountQuery } from '@/shared/api/account-api';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button, buttonVariants } from '@/shared/ui/button';
import { LoadState } from '@/shared/ui/load-state';
import { Message } from '@/shared/ui/message';
import { useGetHighlightInfiniteQuery, useGetHighlightsInfiniteQuery } from '../api';
import { AddStory } from './add-story';
import { DeleteFolder } from './delete-folder';
import { FolderGrid } from './folder-grid';
import { HighlightViewer } from './highlight-viewer';
import { HighlightsRow } from './highlights-row';
import { RenameForm } from './rename-form';

export function HighlightScreen({ id }: { id: string }) {
  const t = useT();
  const router = useRouter();
  const account = useGetAccountQuery();
  const folder = useGetHighlightInfiniteQuery(id);
  const first = folder.data?.pages[0];
  const stories = useMemo(() => folder.data?.pages.flatMap((part) => part.stories) ?? [], [folder.data]);
  const own = useGetHighlightsInfiniteQuery(account.data?.username ?? '', { skip: !account.data });
  const mine = own.data?.pages.some((part) => part.highlights.some((item) => item.id === id)) ?? false;
  const [opened, setOpened] = useState<number>();
  const [renaming, setRenaming] = useState(false);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState(false);
  const { hasNextPage, isFetching, isError, fetchNextPage } = folder;

  useEffect(() => {
    if (hasNextPage && !isFetching && !isError) void fetchNextPage();
  }, [hasNextPage, isFetching, isError, fetchNextPage]);

  if (errorData(folder.error).code === 'not_found' || errorData(folder.error).code === 'forbidden') {
    return (
      <Message text={t('highlights.unavailable')}>
        <Link href="/" className={buttonVariants()}>
          {t('action.home')}
        </Link>
      </Message>
    );
  }

  return (
    <LoadState request={{ ...folder, isError: folder.isError && !folder.data }}>
      {() => (
        <div className="mx-auto max-w-4xl">
          {account.data && mine && <HighlightsRow author={account.data.username} />}
          <div className="flex items-center justify-between px-4 py-3">
            <h1 className="text-xl font-semibold">{first?.name}</h1>
            {mine && (
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => setRenaming(true)}>
                  {t('highlights.rename')}
                </Button>
                <Button variant="ghost" onClick={() => setAdding(true)}>
                  {t('highlights.add')}
                </Button>
                <Button variant="ghost" onClick={() => setRemoving(true)}>
                  {t('highlights.delete')}
                </Button>
              </div>
            )}
          </div>
          <FolderGrid stories={stories} onOpen={setOpened} />
          {opened !== undefined && account.data && (
            <HighlightViewer id={id} stories={stories} start={opened} mine={mine} author={account.data.username} onClose={() => setOpened(undefined)} />
          )}
          {renaming && first && <RenameForm id={id} name={first.name} onClose={() => setRenaming(false)} />}
          {adding && <AddStory id={id} taken={stories.map(({ id: storyId }) => storyId)} onClose={() => setAdding(false)} />}
          {removing && <DeleteFolder id={id} onGone={() => router.replace('/')} onClose={() => setRemoving(false)} />}
        </div>
      )}
    </LoadState>
  );
}
