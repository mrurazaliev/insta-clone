import { useRef, useState } from 'react';
import { notPrepared } from '@/features/reels/create/use-publish-reel';
import { errorData } from '@/shared/api/api-error';
import { useChange } from '@/shared/api/use-change';
import { cleanText } from '@/shared/lib/text-rules';
import { useCreatePostMutation, useSendPhotoMutation, useSendVideoMutation, type Post } from '../api';
import { cutPhoto } from '@/shared/lib/cut-photo';
import type { Draft, Photo, Problem } from './draft';
import { drawCover } from './draw-cover';

// This answer comes after the server has looked for the post, so there is none.
// «Too many requests» says nothing: the general limiter answers before anything is looked for.
const noPost = ['photos_missing'];

// Which video is being prepared, and how much of it is ready.
type Preparing = { n: number; total: number; percent: number };

// Sends the draft: the videos are prepared, then come the photos and videos one by one, then the post once (ADR-0013).
// `onPublished` gets no post when it was published by a lost request and deleted since.
export function usePublish(draft: Draft, onPublished: (post?: Post) => void) {
  const [sendPhoto] = useSendPhotoMutation();
  const [sendVideo] = useSendVideoMutation();
  const [createPost] = useCreatePostMutation();
  const { run, cancel, state, waking } = useChange();
  // one for the whole window, so a repeated sending never makes a second post
  const [requestId] = useState(() => crypto.randomUUID());
  // ids of the photos that the server already has: a repeat does not send them again
  const sent = useRef(new Map<string, string>());
  // photos whose videos the server has too
  const withVideo = useRef(new Set<string>());
  // it takes long to prepare a video, so each is kept while the window is open
  const prepared = useRef(new WeakMap<File, Blob>());
  const [preparing, setPreparing] = useState<Preparing>();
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

  // a photo that was moved, got another shape or another look since is another file
  const keyOf = ({ id, crop, look }: Photo) => JSON.stringify([id, draft.shape, crop, look]);

  // One at a time. Says whether all of them are ready.
  const prepareVideos = async (signal: AbortSignal) => {
    const files = draft.photos.filter(({ video }) => video).map(({ file }) => file);
    try {
      for (const [index, file] of files.entries()) {
        if (prepared.current.has(file)) continue;
        const { prepareVideo } = await import('@/features/stories/create/video/prepare-video');
        const tell = (percent: number) => setPreparing({ n: index + 1, total: files.length, percent });
        prepared.current.set(file, await prepareVideo(file, signal, tell));
      }
      return true;
    } catch {
      return false;
    } finally {
      setPreparing(undefined);
    }
  };

  // stops the request when the sending is cancelled
  const answerOf = async <T>(request: Promise<T> & { abort: () => void }, signal: AbortSignal) => {
    const stop = () => request.abort();
    signal.addEventListener('abort', stop);
    const answer = await request;
    signal.removeEventListener('abort', stop);
    return answer;
  };

  // comes back with the ids of all photos, or with an error
  const sendPhotos = async (signal: AbortSignal) => {
    const ids: string[] = [];
    setSentCount(0);

    for (const photo of draft.photos) {
      const key = keyOf(photo);
      if (!sent.current.has(key)) {
        const cut = photo.video ? drawCover(photo.video.cover, draft.shape) : cutPhoto(photo, draft.shape);
        const file = await cut.catch(() => null);
        if (signal.aborted) return {};
        if (!file) return { refused: { file: photo.name, reason: 'broken' } as const };

        const { data, error } = await answerOf(sendPhoto({ photo: file, shape: draft.shape }), signal);

        const { code, reason } = errorData(error);
        if (code === 'photo_rejected' && reason) return { refused: { file: photo.name, reason } };
        if (!data) return { error };
        sent.current.set(key, data.id);
      }
      const id = sent.current.get(key)!;
      if (photo.video && !withVideo.current.has(id)) {
        const { error } = await answerOf(sendVideo({ photo: id, video: prepared.current.get(photo.file)! }), signal);
        if (error) return { error };
        withVideo.current.add(id);
      }
      ids.push(id);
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

  const sendAll = async (signal: AbortSignal) => {
    const photos = await sendPhotos(signal);
    return photos.ids && !signal.aborted ? createOnce(photos.ids) : photos;
  };

  const send = async (signal: AbortSignal) => {
    if (!(await prepareVideos(signal))) return { error: { data: { code: notPrepared } } };

    const hadPhotos = sent.current.size > 0;
    const answer = await sendAll(signal);
    if (!hadPhotos || errorData(answer.error).code !== 'photos_missing') return { data: answer };
    // the server deletes photos that waited for their post too long: send them again (005-AC87)
    sent.current.clear();
    return { data: await sendAll(signal) };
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
    preparing,
    sentCount,
    error,
    refused,
  };
}
