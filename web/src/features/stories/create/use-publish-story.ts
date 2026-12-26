import { useRef, useState } from 'react';
import { errorData } from '@/shared/api/api-error';
import { useChange } from '@/shared/api/use-change';
import { useCreateStoryMutation, useSendStoryPhotoMutation, useSendStoryVideoMutation, type Story } from '../api';
import type { ChosenFile, Draft } from './draft';

// our own code, the server never sends it
export const notPrepared = 'not_prepared';

const codeOf = (error: unknown) => errorData(error).code;

// Sends the draft: a video is prepared, then come the files, then the Story once (ADR-0013).
// `onPublished` gets no Story when it was published by a lost request and deleted since.
export function usePublishStory({ chosen, mentions }: Draft, onPublished: (story?: Story) => void) {
  const [sendPhoto] = useSendStoryPhotoMutation();
  const [sendVideo] = useSendStoryVideoMutation();
  const [createStory] = useCreateStoryMutation();
  const { run, cancel, state, waking } = useChange();
  // one for the whole window, so a repeated sending never makes a second Story
  const [requestId] = useState(() => crypto.randomUUID());
  // ids of the files that the server already has: a repeat does not send them again
  const sent = useRef(new WeakMap<Blob, string>());
  // the last prepared video, it takes long to make
  const prepared = useRef<{ from: File; video: Blob }>(null);
  // how much of the video is ready, only while it is being prepared
  const [percent, setPercent] = useState<number>();
  // the Story itself is being created, it is too late to cancel
  const [isCreating, setIsCreating] = useState(false);
  // the answer about the Story was lost: it may exist, so nothing in the window can be changed (010-AC33)
  const [isUnknown, setIsUnknown] = useState(false);
  const [error, setError] = useState<unknown>();

  // comes back with the files as they are sent, or with an error
  const prepare = async ({ file, video }: ChosenFile, signal: AbortSignal) => {
    if (!video) return { file };
    if (prepared.current?.from !== file) {
      try {
        const { prepareVideo } = await import('./video/prepare-video');
        prepared.current = { from: file, video: await prepareVideo(file, signal, setPercent) };
      } catch {
        return { error: { data: { code: notPrepared } } };
      } finally {
        setPercent(undefined);
      }
    }
    return { file: prepared.current.video, cover: video.cover };
  };

  const sendFile = async (file: Blob, send: typeof sendPhoto, signal: AbortSignal) => {
    const id = sent.current.get(file);
    if (id) return { id };

    const request = send(file);
    const stop = () => request.abort();
    signal.addEventListener('abort', stop);
    const { data, error } = await request;
    signal.removeEventListener('abort', stop);

    if (data) sent.current.set(file, data.id);
    return { id: data?.id, error };
  };

  const createOnce = async (file: string, cover: string | undefined, color: string) => {
    setIsCreating(true);
    const answer = await createStory({ requestId, file, cover, color, mentions });
    setIsCreating(false);

    const code = codeOf(answer.error);
    if (answer.error && (!code || code === 'connection_lost')) setIsUnknown(true);
    // only these answers come after the server has looked for the Story: other errors say nothing about it
    else if (!answer.error || code === 'files_missing') setIsUnknown(false);
    return answer;
  };

  const publish = async () => {
    if (!chosen) return;
    setError(undefined);

    const result = await run<Story>(async (signal) => {
      const { file, cover, error } = await prepare(chosen, signal);
      if (!file || signal.aborted) return { error };

      const send = async () => {
        const first = cover && (await sendFile(cover, sendPhoto, signal));
        if (first && (!first.id || signal.aborted)) return { error: first.error };
        const { id, error } = await sendFile(file, cover ? sendVideo : sendPhoto, signal);
        return id && !signal.aborted ? createOnce(id, first?.id, chosen.color) : { error };
      };
      const wasSent = sent.current.has(file) || (cover !== undefined && sent.current.has(cover));
      const answer = await send();
      if (!wasSent || codeOf(answer.error) !== 'files_missing') return answer;
      // the server deletes a file that waited for its Story too long: send it again (010-AC48)
      sent.current = new WeakMap();
      return send();
    });
    // cancelled, or another sending is still running
    if (!result) return;

    if (result.data || codeOf(result.error) === 'not_found') onPublished(result.data);
    else setError(result.error);
  };

  return {
    publish,
    cancel: isCreating ? undefined : cancel,
    clearError: () => setError(undefined),
    isSending: state !== 'idle',
    isUnknown,
    waking,
    percent,
    error,
  };
}
