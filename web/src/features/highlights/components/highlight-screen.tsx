'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { errorData } from '@/shared/api/api-error';
import { useGetAccountQuery } from '@/shared/api/account-api';
import { useChange } from '@/shared/api/use-change';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button, buttonVariants } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { Confirm } from '@/shared/ui/confirm';
import { Dialog } from '@/shared/ui/dialog';
import { LoadState } from '@/shared/ui/load-state';
import { Message } from '@/shared/ui/message';
import { TextField } from '@/shared/ui/text-field';
import {
  useAddHighlightStoryMutation,
  useDeleteHighlightMutation,
  useGetHighlightInfiniteQuery,
  useGetHighlightsInfiniteQuery,
  useRenameHighlightMutation,
} from '../api';
import { HighlightViewer } from './highlight-viewer';
import { HighlightsRow } from './highlights-row';
import { PickWait, StoryPick, usePickStories } from './story-pick';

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
          <ul className="grid grid-cols-3 gap-1">
            {stories.map((story, n) => (
              <li key={story.id}>
                <button type="button" onClick={() => setOpened(n)} className="relative block aspect-9/16 w-full overflow-hidden bg-muted">
                  {story.picture && (
                    // eslint-disable-next-line @next/next/no-img-element -- a private link that changes
                    <img src={story.picture} alt="" className="size-full object-cover" />
                  )}
                  <span className="sr-only">{t(story.kind === 'video' ? 'highlights.video' : story.kind === 'post' ? 'highlights.post' : 'highlights.photo')}</span>
                </button>
              </li>
            ))}
          </ul>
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

function RenameForm({ id, name, onClose }: { id: string; name: string; onClose: () => void }) {
  const t = useT();
  const [rename] = useRenameHighlightMutation();
  const { run, state } = useChange();
  const [value, setValue] = useState(name);
  const [error, setError] = useState<unknown>();

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(undefined);
    const result = await run(() => rename({ id, name: value }));
    if (!result) return;
    setError(result.error);
    if (!result.error) onClose();
  };

  return (
    <Dialog title={t('highlights.rename')} locked={state !== 'idle'} onClose={onClose}>
      <form onSubmit={(event) => void submit(event)} className="flex min-h-0 flex-1 flex-col">
        <div className="flex flex-1 flex-col gap-3 p-4">
          <TextField label={t('highlights.name')} value={value} onChange={(event) => setValue(event.target.value)} />
          <ChangeError error={error} failed="highlights.failed" />
        </div>
        <div className="flex justify-end gap-2 border-t p-3">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t('action.cancel')}
          </Button>
          <Button type="submit" disabled={state !== 'idle'}>
            {t('highlights.rename')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function AddStory({ id, taken, onClose }: { id: string; taken: string[]; onClose: () => void }) {
  const t = useT();
  const { stories, loading } = usePickStories(taken);
  const [add] = useAddHighlightStoryMutation();
  const { run, state } = useChange();
  const [story, setStory] = useState('');
  const [error, setError] = useState<unknown>();

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(undefined);
    const result = await run(() => add({ id, story }));
    if (!result) return;
    setError(result.error);
    if (!result.error) onClose();
  };

  return (
    <Dialog title={t('highlights.add')} locked={state !== 'idle'} onClose={onClose}>
      <form onSubmit={(event) => void submit(event)} className="flex min-h-0 flex-1 flex-col">
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
          <StoryPick stories={stories} picked={story ? [story] : []} multiple={false} onToggle={setStory} />
          <PickWait loading={loading} />
          <ChangeError error={error} failed="highlights.failed" />
        </div>
        <div className="flex justify-end gap-2 border-t p-3">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t('action.cancel')}
          </Button>
          <Button type="submit" disabled={state !== 'idle' || !story}>
            {t('highlights.add')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function DeleteFolder({ id, onGone, onClose }: { id: string; onGone: () => void; onClose: () => void }) {
  const t = useT();
  const [remove] = useDeleteHighlightMutation();
  const { run, state } = useChange();
  const [error, setError] = useState<unknown>();

  const confirm = async () => {
    setError(undefined);
    const result = await run(() => remove(id));
    if (!result) return;
    setError(result.error);
    if (!result.error) onGone();
  };

  return (
    <Confirm question={t('highlights.deleteQuestion')} action={t('highlights.delete')} locked={state === 'sending'} waiting={state === 'waiting'} onConfirm={() => void confirm()} onCancel={onClose}>
      <ChangeError error={error} failed="highlights.failed" gone="highlights.unavailable" />
    </Confirm>
  );
}
