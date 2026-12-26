import { useState } from 'react';
import { errorData } from '@/shared/api/api-error';
import { useChange } from '@/shared/api/use-change';
import { cleanText } from '@/shared/lib/text-rules';
import { useSendChatPhotoMutation, useSendMessageMutation, type Message } from '../api';
import { useChosenPhoto, type ChosenPhoto } from './use-chosen-photo';

type Attempt = { requestId: string; text: string };

// Sends the chosen photo, or without one the typed text. Both stay at the field until it is known that the server has saved it.
export function useSendMessage(username: string, messages: Message[], onSent: (message: Message) => void) {
  const [sendMessage] = useSendMessageMutation();
  const [sendChatPhoto] = useSendChatPhotoMutation();
  const { run, cancel, state, waking } = useChange();
  const [typed, setTyped] = useState('');
  const [failure, setFailure] = useState<{ requestId: string; error: unknown }>();
  // Without an answer it is not known whether the message was saved. The same text goes again under the same id,
  // so there is no second message (009-AC18).
  const [unsure, setUnsure] = useState<Attempt[]>([]);
  const text = cleanText(typed);
  const { photo, setPhoto, refuse, ...choice } = useChosenPhoto();

  const isSaved = (requestId: string) => messages.some((message) => message.requestId === requestId);

  const forget = ({ requestId, text: sent }: Attempt) => {
    setUnsure((attempts) => attempts.filter((attempt) => attempt.requestId !== requestId));
    setFailure((before) => (before?.requestId === requestId ? undefined : before));
    setTyped((now) => (cleanText(now) === sent ? '' : now));
  };

  const dropPhoto = () => {
    setPhoto(undefined);
    setFailure(undefined);
  };

  // it was saved after all, and came with the changes of the chat
  const arrived = unsure.find(({ requestId }) => isSaved(requestId));
  if (arrived && state === 'idle') forget(arrived);
  if (photo && isSaved(photo.requestId) && state === 'idle') dropPhoto();

  // The file goes first, then the message with its id. A file the server already has is not sent again.
  const sendPhoto = async (chosen: ChosenPhoto) => {
    const { requestId } = chosen;
    const result = await run(async () => {
      const file = chosen.id ? { data: { id: chosen.id } } : await sendChatPhoto(chosen.file);
      if (!file.data) return { error: file.error };
      setPhoto({ ...chosen, id: file.data.id });
      return sendMessage({ username, requestId, photo: file.data.id });
    });
    if (!result) return false;
    if (result.data) {
      dropPhoto();
      onSent(result.data);
      return true;
    }

    const { code, reason } = errorData(result.error);
    if (code === 'photo_rejected' && reason) {
      refuse(chosen, reason);
      return false;
    }
    // it waited too long and is deleted: the next try sends the file anew
    if (code === 'files_missing') setPhoto({ ...chosen, id: undefined });
    setFailure({ requestId, error: result.error });
    return false;
  };

  // says whether it was sent
  const send = async () => {
    if (photo) {
      setFailure(undefined);
      return sendPhoto(photo);
    }
    const attempt = unsure.find((before) => before.text === text) ?? { requestId: crypto.randomUUID(), text };
    setFailure(undefined);

    const result = await run(() => sendMessage({ username, ...attempt }));
    if (!result) return false;
    if (!result.data) {
      setUnsure((attempts) => [...attempts.filter(({ requestId }) => requestId !== attempt.requestId), attempt]);
      setFailure({ requestId: attempt.requestId, error: result.error });
      return false;
    }
    forget(attempt);
    onSent(result.data);
    return true;
  };

  const discard = () => {
    cancel();
    setTyped('');
    dropPhoto();
  };

  const choosePhoto = (file: File) => {
    setFailure(undefined);
    return choice.choose(file);
  };

  return {
    typed,
    setTyped,
    text,
    photo,
    choosePhoto,
    dropPhoto,
    refused: choice.refused,
    reading: choice.reading,
    send,
    discard,
    state,
    waking,
    error: failure?.error,
  };
}
