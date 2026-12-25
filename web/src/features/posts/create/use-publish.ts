import { useRef, useState } from 'react';
import { useChange } from '@/shared/api/use-change';
import { useCreatePostMutation, useSendPhotoMutation, type Post } from '../api';
import { cleanCaption } from '../rules';
import { cutPhoto } from './cut-photo';
import type { Draft, Photo } from './draft';

// Sends the draft: first the photos one by one, then the post once (ADR-0013).
export function usePublish(draft: Draft, onPublished: (post: Post) => void) {
  const [sendPhoto] = useSendPhotoMutation();
  const [createPost] = useCreatePostMutation();
  const { run, state, waking } = useChange();
  // one for the whole window, so a repeated sending never makes a second post
  const [requestId] = useState(() => crypto.randomUUID());
  // ids of the photos that the server already has: a repeat does not send them again
  const sent = useRef(new Map<string, string>());
  const [sentCount, setSentCount] = useState(0);
  const [error, setError] = useState<unknown>();

  // a photo that was moved or got another shape since is another file
  const keyOf = ({ id, crop }: Photo) => JSON.stringify([id, draft.shape, crop]);

  const send = async () => {
    const { shape, photos } = draft;
    const ids: string[] = [];

    for (const photo of photos) {
      const key = keyOf(photo);
      if (!sent.current.has(key)) {
        const { data, error } = await sendPhoto({ photo: await cutPhoto(photo, shape), shape });
        if (!data) return { error };
        sent.current.set(key, data.id);
      }
      ids.push(sent.current.get(key)!);
      setSentCount(ids.length);
    }

    return createPost({ requestId, shape, caption: cleanCaption(draft.caption), photos: ids });
  };

  const publish = async () => {
    setError(undefined);
    setSentCount(0);
    const result = await run(send);
    if (result?.data) onPublished(result.data);
    else setError(result?.error);
  };

  return { publish, isSending: state !== 'idle', waking, sentCount, error };
}
