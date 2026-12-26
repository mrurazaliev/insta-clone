'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { useGetArchiveStoriesInfiniteQuery } from '@/features/archive/api';
import { useGetStoriesQuery } from '@/features/stories/api';
import { errorData } from '@/shared/api/api-error';
import { useGetAccountQuery } from '@/shared/api/account-api';
import { useChange } from '@/shared/api/use-change';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button, buttonVariants } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { Confirm } from '@/shared/ui/confirm';
import { LoadState } from '@/shared/ui/load-state';
import { Message } from '@/shared/ui/message';
import { TextField } from '@/shared/ui/text-field';
import {
  useAddHighlightStoryMutation,
  useDeleteHighlightMutation,
  useGetHighlightInfiniteQuery,
  useGetHighlightStoryQuery,
  useGetHighlightsInfiniteQuery,
  useRemoveHighlightStoryMutation,
  useRenameHighlightMutation,
} from '../api';
import { HighlightsRow } from './highlights-row';

export function HighlightScreen({ id }: { id: string }) {
  const t = useT();
  const router = useRouter();
  const account = useGetAccountQuery();
  const folder = useGetHighlightInfiniteQuery(id);
  const first = folder.data?.pages[0];
  const stories = useMemo(() => folder.data?.pages.flatMap((part) => part.stories) ?? [], [folder.data]);
  const own = useGetHighlightsInfiniteQuery(account.data?.username ?? '', { skip: !account.data });
  const mine = own.data?.pages.some((part) => part.highlights.some((item) => item.id === id)) ?? false;
  const [opened, setOpened] = useState<string>();
  const [renaming, setRenaming] = useState(false);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState(false);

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
            {stories.map((story) => (
              <li key={story.id}>
                <button type="button" onClick={() => setOpened(story.id)} className="relative block aspect-9/16 w-full overflow-hidden bg-muted">
                  <span className="sr-only">{story.kind}</span>
                </button>
              </li>
            ))}
          </ul>
          {opened && <HighlightStory id={id} storyId={opened} mine={mine} onClose={() => setOpened(undefined)} />}
          {renaming && first && <RenameForm id={id} name={first.name} onClose={() => setRenaming(false)} />}
          {adding && <AddStory id={id} taken={stories.map(({ id: storyId }) => storyId)} onClose={() => setAdding(false)} />}
          {removing && <DeleteFolder id={id} onGone={() => router.replace('/')} onClose={() => setRemoving(false)} />}
        </div>
      )}
    </LoadState>
  );
}

function HighlightStory({ id, storyId, mine, onClose }: { id: string; storyId: string; mine: boolean; onClose: () => void }) {
  const t = useT();
  const request = useGetHighlightStoryQuery({ id, storyId });
  const [remove] = useRemoveHighlightStoryMutation();
  const { run, state } = useChange();
  const [error, setError] = useState<unknown>();

  if (errorData(request.error).code === 'not_found') {
    return (
      <Message text={t('highlights.unavailable')}>
        <Button onClick={onClose}>{t('action.close')}</Button>
      </Message>
    );
  }

  const takeOut = async () => {
    setError(undefined);
    const result = await run(() => remove({ id, storyId }));
    if (!result) return;
    setError(result.error);
    if (!result.error) onClose();
  };

  return (
    <LoadState request={request}>
      {({ story, links }) => (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-black/90 p-4">
          <div className="relative aspect-9/16 w-full max-w-sm overflow-hidden" style={{ backgroundColor: story.color ?? '#000' }}>
            {links.file &&
              (story.kind === 'video' ? (
                <video src={links.file} poster={links.cover ?? undefined} controls className="size-full object-contain" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element -- a private link that changes
                <img src={links.file} alt="" className="size-full object-contain" />
              ))}
          </div>
          <ChangeError error={error} failed="highlights.failed" gone="highlights.unavailable" />
          <div className="mt-3 flex gap-2">
            <Button variant="ghost" className="text-white" onClick={onClose}>
              {t('action.close')}
            </Button>
            {mine && (
              <Button onClick={() => void takeOut()} disabled={state !== 'idle'}>
                {t('highlights.remove')}
              </Button>
            )}
          </div>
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
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4">
      <form onSubmit={(event) => void submit(event)} className="flex w-full max-w-sm flex-col gap-3 rounded-xl bg-background p-4">
        <TextField label={t('highlights.name')} value={value} onChange={(event) => setValue(event.target.value)} />
        <ChangeError error={error} failed="highlights.failed" />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t('action.cancel')}
          </Button>
          <Button type="submit" disabled={state !== 'idle'}>
            {t('highlights.rename')}
          </Button>
        </div>
      </form>
    </div>
  );
}

function AddStory({ id, taken, onClose }: { id: string; taken: string[]; onClose: () => void }) {
  const t = useT();
  const username = useGetAccountQuery().data?.username ?? '';
  const active = useGetStoriesQuery(username, { skip: !username });
  const archived = useGetArchiveStoriesInfiniteQuery();
  const [add] = useAddHighlightStoryMutation();
  const { run, state } = useChange();
  const [story, setStory] = useState('');
  const [error, setError] = useState<unknown>();
  const choices = useMemo(() => {
    const live = active.data?.stories.map(({ id: storyId }) => storyId) ?? [];
    const old = archived.data?.pages.flatMap((part) => part.stories.map(({ id: storyId }) => storyId)) ?? [];
    return [...live, ...old.filter((one) => !live.includes(one))].filter((one) => !taken.includes(one));
  }, [active.data, archived.data, taken]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(undefined);
    const result = await run(() => add({ id, story }));
    if (!result) return;
    setError(result.error);
    if (!result.error) onClose();
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4">
      <form onSubmit={(event) => void submit(event)} className="flex w-full max-w-sm flex-col gap-3 rounded-xl bg-background p-4">
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm text-muted-foreground">{t('highlights.pick')}</legend>
          {choices.map((one) => (
            <label key={one} className="flex items-center gap-2 text-sm">
              <input type="radio" name="story" checked={story === one} onChange={() => setStory(one)} />
              {one}
            </label>
          ))}
        </fieldset>
        <ChangeError error={error} failed="highlights.failed" />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t('action.cancel')}
          </Button>
          <Button type="submit" disabled={state !== 'idle' || !story}>
            {t('highlights.add')}
          </Button>
        </div>
      </form>
    </div>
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
    <Confirm question={t('highlights.delete')} action={t('highlights.delete')} locked={state === 'sending'} waiting={state === 'waiting'} onConfirm={() => void confirm()} onCancel={onClose}>
      <ChangeError error={error} failed="highlights.failed" gone="highlights.unavailable" />
    </Confirm>
  );
}
