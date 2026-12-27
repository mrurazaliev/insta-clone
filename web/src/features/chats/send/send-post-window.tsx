'use client';

import { Search } from 'lucide-react';
import { useImperativeHandle, useRef, useState } from 'react';
import { errorData } from '@/shared/api/api-error';
import { useChange } from '@/shared/api/use-change';
import { BetweenFeaturesProvider, useBetweenFeatures } from '@/shared/lib/between-features';
import { cleanText, isTooLong } from '@/shared/lib/text-rules';
import { useT } from '@/shared/lib/i18n/use-t';
import { useBackGuard } from '@/shared/lib/use-back-guard';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { Dialog } from '@/shared/ui/dialog';
import { Spinner } from '@/shared/ui/spinner';
import { TextField } from '@/shared/ui/text-field';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useSendMessageMutation, type Peer } from '../api';
import { cleanSearch, FoundPeople, longestSearch } from '../new/found-people';
import { peopleGrid, PersonCell, RecentPeople } from './people-grid';
import { ShareRow } from './share-row';
import { StoryMessageForm } from './story-message-form';

// at once; the server lets a person start 20 new chats in an hour
const mostPeople = 10;

// after these errors the next person would not get the post either
const stops = ['attachment_gone', 'connection_lost', 'too_many_requests'];

// Lets a post and a text about a Story be sent in a chat from any place of the site.
export function SendPostProvider({ children }: { children: React.ReactNode }) {
  const others = useBetweenFeatures();
  const { addToStory } = others;
  const [postId, setPostId] = useState<string | null>(null);
  const handle = useRef<{ tryClose: () => boolean }>(null);
  const { enter, leave } = useBackGuard(() => {
    const mayClose = handle.current?.tryClose() ?? true;
    if (mayClose) setPostId(null);
    return mayClose;
  });

  const sendPost = (id: string) => {
    enter();
    setPostId(id);
  };
  const close = () => {
    setPostId(null);
    void leave();
  };

  const openStory = () => {
    if (!postId) return;
    close();
    addToStory(postId);
  };

  return (
    <BetweenFeaturesProvider value={{ ...others, sendPost, StoryMessageForm }}>
      {children}
      {postId && <ShareWindow ref={handle} postId={postId} onStory={openStory} onClose={close} />}
    </BetweenFeaturesProvider>
  );
}

type Props = { ref: React.Ref<{ tryClose: () => boolean }>; postId: string; onStory: () => void; onClose: () => void };

// People to send the post to, and below them the link and other applications. Once somebody is chosen, the text and «Send» stand there.
function ShareWindow({ ref, postId, onStory, onClose }: Props) {
  const t = useT();
  const [typed, setTyped] = useState('');
  const search = cleanSearch(typed);
  const [picked, setPicked] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const tooLong = isTooLong(note);
  const [sendMessage] = useSendMessageMutation();
  const { run, state, waking } = useChange();
  const [result, setResult] = useState<{ error?: unknown }>();
  // when an answer was lost, the same person does not get the post twice (009-AC55)
  const requestIds = useRef(new Map<string, string>());
  const isIdle = state === 'idle';
  const isFull = picked.length === mostPeople;
  const { code } = errorData(result?.error);

  // a closed window would not say who did not get the post
  useImperativeHandle(ref, () => ({ tryClose: () => state !== 'sending' }));

  const toggle = (username: string) => {
    setResult(undefined);
    setPicked(picked.includes(username) ? picked.filter((one) => one !== username) : [...picked, username]);
  };

  const send = async () => {
    setResult(undefined);
    const text = cleanText(note) || undefined;
    const done: string[] = [];
    let textChanged = false;

    const answer = await run(async () => {
      let failure: unknown;
      for (const username of picked) {
        const requestId = requestIds.current.get(username) ?? crypto.randomUUID();
        requestIds.current.set(username, requestId);
        const { data, error } = await sendMessage({ username, requestId, post: postId, text });
        if (!error) {
          requestIds.current.delete(username);
          done.push(username);
          textChanged ||= (data.text ?? undefined) !== text;
          continue;
        }
        // «Try again» helps with any error but this one, so the others are said first
        if (!failure || errorData(error).code !== 'reply_awaited') failure = error;
        if (stops.includes(errorData(error).code ?? '')) break;
      }
      return { error: failure };
    });
    if (!answer) return;

    setPicked(picked.filter((username) => !done.includes(username)));
    // a text that was changed after a lost answer stays
    if (!answer.error && !textChanged) setNote('');
    setResult(answer);
  };

  const cell = (person: Peer) => {
    const isPicked = picked.includes(person.username);
    return <PersonCell person={person} isPicked={isPicked} disabled={isFull && !isPicked} onToggle={() => toggle(person.username)} />;
  };

  return (
    <Dialog title={t('chat.sendPost')} onClose={onClose} locked={state === 'sending'} centred closeFirst>
      <div className="flex min-h-0 flex-1 flex-col gap-3 px-4 pt-4 md:grow-0 md:basis-[26rem]">
        <div className="flex shrink-0 items-center gap-2 rounded-lg bg-muted px-3 focus-within:ring-2 focus-within:ring-ring">
          <Search aria-hidden className="size-5 text-muted-foreground" />
          <input
            type="text"
            aria-label={t('chat.search')}
            placeholder={t('chat.search')}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            maxLength={longestSearch}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none"
          />
        </div>
        <fieldset disabled={!isIdle} className="relative min-h-0 min-w-0 flex-1 overflow-y-auto">
          {search ? (
            <FoundPeople text={search} none="chat.nobody" className={peopleGrid}>
              {cell}
            </FoundPeople>
          ) : (
            <RecentPeople>{cell}</RecentPeople>
          )}
        </fieldset>
      </div>
      <div className="flex shrink-0 flex-col gap-2 border-t py-3">
        {waking && <WakingMessage className="px-4 text-sm" />}
        {result && !result.error && (
          <p role="status" className="text-center text-sm">
            {t('chat.sent')}
          </p>
        )}
        {code === 'attachment_gone' ? (
          <p role="alert" className="px-4 text-center text-sm text-danger">
            {t('chat.postUnavailable')}
          </p>
        ) : (
          <ChangeError error={result?.error} failed="error.send">
            {/* only an answer of that person helps */}
            {code !== 'reply_awaited' && <Button disabled={tooLong} onClick={() => void send()}>{t('action.retry')}</Button>}
          </ChangeError>
        )}
        {picked.length > 0 ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void send();
            }}
            className="flex flex-col gap-2 px-4"
          >
            {/* somebody found by a search is not in the grid any more */}
            <p className="truncate text-sm text-muted-foreground">
              {t('chat.to')} {picked.join(', ')}
            </p>
            {isFull && <p className="text-sm">{t('share.most', { n: mostPeople })}</p>}
            <TextField
              label={t('chat.field')}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              readOnly={!isIdle}
              autoComplete="off"
              error={tooLong ? t('chat.long') : undefined}
            />
            <Button type="submit" disabled={!isIdle || tooLong} className="h-11">
              {isIdle ? t('chat.send') : <Spinner className="size-5 text-current" />}
            </Button>
          </form>
        ) : (
          <ShareRow postId={postId} onStory={onStory} />
        )}
      </div>
    </Dialog>
  );
}
