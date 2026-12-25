import { useRef, useState } from 'react';
import { errorData } from '@/shared/api/api-error';
import { useChange } from '@/shared/api/use-change';
import { useCreateStoryMutation, useSendStoryPhotoMutation, type Story } from '../api';
import type { Draft } from './draft';

const codeOf = (error: unknown) => errorData(error).code;

// Sends the draft: first the file, then the Story once (ADR-0013).
// `onPublished` gets no Story when it was published by a lost request and deleted since.
export function usePublishStory({ chosen, mentions }: Draft, onPublished: (story?: Story) => void) {
  const [sendPhoto] = useSendStoryPhotoMutation();
  const [createStory] = useCreateStoryMutation();
  const { run, cancel, state, waking } = useChange();
  // one for the whole window, so a repeated sending never makes a second Story
  const [requestId] = useState(() => crypto.randomUUID());
  // the file that the server already has: a repeat does not send it again
  const sent = useRef<{ file: File; id: string }>(null);
  // the Story itself is being created, it is too late to cancel
  const [isCreating, setIsCreating] = useState(false);
  // the answer about the Story was lost: it may exist, so nothing in the window can be changed (010-AC33)
  const [isUnknown, setIsUnknown] = useState(false);
  const [error, setError] = useState<unknown>();

  const sendFile = async (file: File, signal: AbortSignal) => {
    if (sent.current?.file === file) return { id: sent.current.id };

    const request = sendPhoto(file);
    const stop = () => request.abort();
    signal.addEventListener('abort', stop);
    const { data, error } = await request;
    signal.removeEventListener('abort', stop);

    if (data) sent.current = { file, id: data.id };
    return { id: data?.id, error };
  };

  const createOnce = async (file: string, color: string) => {
    setIsCreating(true);
    const answer = await createStory({ requestId, file, color, mentions });
    setIsCreating(false);

    const code = codeOf(answer.error);
    if (answer.error && (!code || code === 'connection_lost')) setIsUnknown(true);
    // only these answers come after the server has looked for the Story: other errors say nothing about it
    else if (!answer.error || code === 'files_missing') setIsUnknown(false);
    return answer;
  };

  const publish = async () => {
    if (!chosen) return;
    const { file, color } = chosen;
    setError(undefined);

    const send = async (signal: AbortSignal) => {
      const { id, error } = await sendFile(file, signal);
      return id && !signal.aborted ? createOnce(id, color) : { error };
    };
    const result = await run<Story>(async (signal) => {
      const wasSent = sent.current?.file === file;
      const answer = await send(signal);
      if (!wasSent || codeOf(answer.error) !== 'files_missing') return answer;
      // the server deletes a file that waited for its Story too long: send it again (010-AC48)
      sent.current = null;
      return send(signal);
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
    error,
  };
}
