import { useRef, useState } from 'react';
import type { Post } from '@/features/posts/api';
import { errorData } from '@/shared/api/api-error';
import { useChange } from '@/shared/api/use-change';
import { cleanText } from '@/shared/lib/text-rules';
import { useCreateReelMutation, useSendReelFileMutation } from '../api';
import type { ReelDraft } from './use-reel-draft';

// our own code, the server never sends it
export const notPrepared = 'not_prepared';

const codeOf = (error: unknown) => errorData(error).code;

// Sends the draft: the video is prepared, then come the cover and the video, then the Reel once (ADR-0013).
// `onPublished` gets no Reel when it was published by a lost request and deleted since.
export function usePublishReel({ chosen, cover, withSound, caption, isAi }: ReelDraft, onPublished: (reel?: Post) => void) {
  const [sendReelFile] = useSendReelFileMutation();
  const [createReel] = useCreateReelMutation();
  const { run, cancel, state, waking } = useChange();
  // one for the whole window, so a repeated sending never makes a second Reel
  const [requestId] = useState(() => crypto.randomUUID());
  // ids of the files that the server already has: a repeat does not send them again
  const sent = useRef(new WeakMap<Blob, string>());
  // the last prepared video, it takes long to make
  const prepared = useRef<{ from: File; withSound: boolean; video: Blob }>(null);
  // how much of the video is ready, only while it is being prepared
  const [percent, setPercent] = useState<number>();
  // the Reel itself is being created, it is too late to cancel
  const [isCreating, setIsCreating] = useState(false);
  // the answer about the Reel was lost: it may exist, so nothing in the window can be changed (012-AC8)
  const [isUnknown, setIsUnknown] = useState(false);
  const [error, setError] = useState<unknown>();

  // comes back with the video as it is sent, or with nothing when it could not be made
  const prepare = async (file: File, signal: AbortSignal) => {
    const last = prepared.current;
    if (last?.from === file && last.withSound === withSound) return last.video;
    try {
      const { prepareVideo } = await import('@/features/stories/create/video/prepare-video');
      const video = await prepareVideo(file, signal, setPercent, withSound);
      prepared.current = { from: file, withSound, video };
      return video;
    } catch {
      return undefined;
    } finally {
      setPercent(undefined);
    }
  };

  const sendFile = async (file: Blob, kind: 'video' | 'cover', signal: AbortSignal) => {
    const id = sent.current.get(file);
    if (id) return { id };

    const request = sendReelFile({ file, kind });
    const stop = () => request.abort();
    signal.addEventListener('abort', stop);
    const { data, error } = await request;
    signal.removeEventListener('abort', stop);

    if (data) sent.current.set(file, data.id);
    return { id: data?.id, error };
  };

  const createOnce = async (video: string, cover: string) => {
    setIsCreating(true);
    const answer = await createReel({ requestId, video, cover, caption: cleanText(caption), isAi });
    setIsCreating(false);

    const code = codeOf(answer.error);
    if (answer.error && (!code || code === 'connection_lost')) setIsUnknown(true);
    // only these answers come after the server has looked for the Reel: other errors say nothing about it
    else if (!answer.error || code === 'files_missing') setIsUnknown(false);
    return answer;
  };

  const publish = async () => {
    if (!chosen || !cover) return;
    setError(undefined);

    const result = await run<Post>(async (signal) => {
      const video = await prepare(chosen.file, signal);
      if (!video || signal.aborted) return { error: { data: { code: notPrepared } } };

      const send = async () => {
        const first = await sendFile(cover.image, 'cover', signal);
        if (!first.id || signal.aborted) return { error: first.error };
        const second = await sendFile(video, 'video', signal);
        return second.id && !signal.aborted ? createOnce(second.id, first.id) : { error: second.error };
      };
      const wasSent = sent.current.has(cover.image) || sent.current.has(video);
      const answer = await send();
      if (!wasSent || codeOf(answer.error) !== 'files_missing') return answer;
      // the server deletes a file that waited for its Reel too long: send it again (012-AC14)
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
