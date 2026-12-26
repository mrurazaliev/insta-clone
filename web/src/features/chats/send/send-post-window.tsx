'use client';

import { CirclePlus } from 'lucide-react';
import { useRef, useState } from 'react';
import { errorData } from '@/shared/api/api-error';
import { useChange } from '@/shared/api/use-change';
import { BetweenFeaturesProvider, useBetweenFeatures } from '@/shared/lib/between-features';
import { cleanText, isTooLong } from '@/shared/lib/text-rules';
import { useT } from '@/shared/lib/i18n/use-t';
import { useBackGuard } from '@/shared/lib/use-back-guard';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { Dialog } from '@/shared/ui/dialog';
import { TextField } from '@/shared/ui/text-field';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useSendMessageMutation } from '../api';
import { ChatList } from '../list/chat-list';
import { cleanSearch, FoundPeople, longestSearch, PersonLine, personRow } from '../new/found-people';
import { StoryMessageForm } from './story-message-form';

// Lets a post and a text about a Story be sent in a chat from any place of the site.
export function SendPostProvider({ children }: { children: React.ReactNode }) {
  const others = useBetweenFeatures();
  const { addToStory } = others;
  const [postId, setPostId] = useState<string | null>(null);
  const { enter, leave } = useBackGuard(() => {
    setPostId(null);
    return true;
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
      {postId && <SendPostWindow postId={postId} onStory={openStory} onClose={close} />}
    </BetweenFeaturesProvider>
  );
}

// One's chats and a search of people: a click on one of them sends the post. The window stays, for another one.
function SendPostWindow({ postId, onStory, onClose }: { postId: string; onStory: () => void; onClose: () => void }) {
  const t = useT();
  const [typed, setTyped] = useState('');
  const search = cleanSearch(typed);
  const [note, setNote] = useState('');
  const tooLong = isTooLong(note);
  const [sendMessage] = useSendMessageMutation();
  const { run, state, waking } = useChange();
  const [result, setResult] = useState<{ username: string; error?: unknown }>();
  // when an answer was lost, the same person does not get the post twice (009-AC55)
  const requestIds = useRef(new Map<string, string>());
  const isIdle = state === 'idle';
  const { code } = errorData(result?.error);

  const send = async (username: string) => {
    setResult(undefined);
    const requestId = requestIds.current.get(username) ?? crypto.randomUUID();
    requestIds.current.set(username, requestId);
    const answer = await run(() => sendMessage({ username, requestId, post: postId, text: cleanText(note) || undefined }));
    if (!answer) return;
    if (!answer.error) {
      requestIds.current.delete(username);
      // a text that was changed after a lost answer stays
      if (cleanText(note) === (answer.data?.text ?? '')) setNote('');
    }
    setResult({ username, error: answer.error });
  };

  return (
    <Dialog title={t('chat.sendPost')} onClose={onClose} locked={state === 'sending'}>
      <div className="flex min-h-0 flex-1 flex-col gap-2 p-4 md:grow-0 md:basis-[28rem]">
        <Button variant="ghost" disabled={!isIdle} onClick={onStory} className="shrink-0 self-start">
          <CirclePlus aria-hidden className="size-5" />
          {t('chat.addToStory')}
        </Button>
        <TextField
          label={t('chat.to')}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          maxLength={longestSearch}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
        />
        <fieldset disabled={!isIdle || tooLong} className="relative min-h-0 flex-1 overflow-y-auto">
          {search ? (
            <FoundPeople text={search} none="chat.nobody">
              {(person) => (
                <button type="button" onClick={() => void send(person.username)} className={personRow}>
                  <PersonLine person={person} />
                </button>
              )}
            </FoundPeople>
          ) : (
            <ChatList onOpen={(username) => void send(username)} empty={<></>} />
          )}
        </fieldset>
        <TextField
          label={t('chat.field')}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          readOnly={!isIdle}
          autoComplete="off"
          error={tooLong ? t('chat.long') : undefined}
        />
        {waking && <WakingMessage className="text-sm" />}
        {result && !result.error && (
          <p role="status" className="text-center text-sm">
            {t('chat.sent')}
          </p>
        )}
        {code === 'attachment_gone' ? (
          <p role="alert" className="text-center text-sm text-danger">
            {t('chat.postUnavailable')}
          </p>
        ) : (
          <ChangeError error={result?.error} failed="error.send">
            {/* only an answer of that person helps */}
            {code !== 'reply_awaited' && <Button onClick={() => void send(result!.username)}>{t('action.retry')}</Button>}
          </ChangeError>
        )}
      </div>
    </Dialog>
  );
}
