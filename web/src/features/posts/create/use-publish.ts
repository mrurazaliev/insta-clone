import { useRef, useState } from 'react';
import { errorData } from '@/shared/api/api-error';
import { useChange } from '@/shared/api/use-change';
import { cleanText } from '@/shared/lib/text-rules';
import { useCreatePostMutation, useSendPhotoMutation, type Post } from '../api';
import { cutPhoto } from '@/shared/lib/cut-photo';
import type { Draft, Photo, Problem } from './draft';

// This answer comes after the server has looked for the post, so there is none.
// «Too many requests» says nothing: the general limiter answers before anything is looked for.
const noPost = ['photos_missing'];

// Sends the draft: first the photos one by one, then the post once (ADR-0013).
// `onPublished` gets no post when it was published by a lost request and deleted since.
export function usePublish(draft: Draft, onPublished: (post?: Post) => void) {
  const [sendPhoto] = useSendPhotoMutation();
  const [createPost] = useCreatePostMutation();
  const { run, cancel, state, waking } = useChange();
  // one for the whole window, so a repeated sending never makes a second post
  const [requestId] = useState(() => crypto.randomUUID());
  // ids of the photos that the server already has: a repeat does not send them again
  const sent = useRef(new Map<string, string>());
  const [sentCount, setSentCount] = useState(0);
  // the post itself is being created, it is too late to cancel
  const [isCreating, setIsCreating] = useState(false);
  // the answer about the post was lost: it may exist, so nothing in the window can be changed (005-AC71)
  const [isUnknown, setIsUnknown] = useState(false);
  const [error, setError] = useState<unknown>();
  // a photo that the server did not take
  const [refused, setRefused] = useState<Problem>();

  const clearErrors = () => {
    setError(undefined);
    setRefused(undefined);
  };

  // a photo that was moved or got another shape since is another file
  const keyOf = ({ id, crop }: Photo) => JSON.stringify([id, draft.shape, crop]);

  // comes back with the ids of all photos, or with an error
  const sendPhotos = async (signal: AbortSignal) => {
    const ids: string[] = [];
    setSentCount(0);

    for (const photo of draft.photos) {
      const key = keyOf(photo);
      if (!sent.current.has(key)) {
        const file = await cutPhoto(photo, draft.shape).catch(() => null);
        if (signal.aborted) return {};
        if (!file) return { refused: { file: photo.name, reason: 'broken' } as const };

        const request = sendPhoto({ photo: file, shape: draft.shape });
        const stop = () => request.abort();
        signal.addEventListener('abort', stop);
        const { data, error } = await request;
        signal.removeEventListener('abort', stop);

        const { code, reason } = errorData(error);
        if (code === 'photo_rejected' && reason) return { refused: { file: photo.name, reason } };
        if (!data) return { error };
        sent.current.set(key, data.id);
      }
      ids.push(sent.current.get(key)!);
      setSentCount(ids.length);
    }
    return { ids };
  };

  const createOnce = async (photos: string[]) => {
    setIsCreating(true);
    const { data, error } = await createPost({
      requestId,
      shape: draft.shape,
      caption: cleanText(draft.caption),
      isAi: draft.isAi,
      alts: draft.photos.map(({ alt }) => cleanText(alt)),
      photos,
    });
    setIsCreating(false);

    const { code } = errorData(error);
    if (error && (!code || code === 'connection_lost')) setIsUnknown(true);
    else if (!error || noPost.includes(code!)) setIsUnknown(false);
    return { post: data, error };
  };

  const send = async (signal: AbortSignal) => {
    const hadPhotos = sent.current.size > 0;
    let photos = await sendPhotos(signal);
    if (!photos.ids || signal.aborted) return { data: photos };

    let created = await createOnce(photos.ids);
    // the server deletes photos that waited for their post too long: send them again (005-AC87)
    if (hadPhotos && errorData(created.error).code === 'photos_missing') {
      sent.current.clear();
      photos = await sendPhotos(signal);
      if (!photos.ids || signal.aborted) return { data: photos };
      created = await createOnce(photos.ids);
    }
    return { data: created };
  };

  const publish = async () => {
    setSentCount(0);
    const result = await run<{ post?: Post; error?: unknown; refused?: Problem }>(send);
    // cancelled, or another sending is still running
    if (!result) return;

    const { post, error = result.error, refused } = result.data ?? {};
    if (post) onPublished(post);
    else if (errorData(error).code === 'not_found') onPublished();
    else {
      setError(error);
      setRefused(refused);
    }
  };

  return {
    publish,
    cancel: isCreating ? undefined : cancel,
    clearErrors,
    isSending: state !== 'idle',
    isUnknown,
    waking,
    sentCount,
    error,
    refused,
  };
}
