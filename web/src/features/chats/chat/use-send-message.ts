import { useState } from 'react';
import { useChange } from '@/shared/api/use-change';
import { cleanText } from '@/shared/lib/text-rules';
import { useSendMessageMutation, type Message } from '../api';

type Attempt = { requestId: string; text: string };

// Sends the typed text. It stays in the field until it is known that the server has saved it.
export function useSendMessage(username: string, messages: Message[], onSent: (message: Message) => void) {
  const [sendMessage] = useSendMessageMutation();
  const { run, cancel, state, waking } = useChange();
  const [typed, setTyped] = useState('');
  const [failure, setFailure] = useState<{ requestId: string; error: unknown }>();
  // Without an answer it is not known whether the message was saved. The same text goes again under the same id,
  // so there is no second message (009-AC18).
  const [unsure, setUnsure] = useState<Attempt[]>([]);
  const text = cleanText(typed);

  const forget = ({ requestId, text: sent }: Attempt) => {
    setUnsure((attempts) => attempts.filter((attempt) => attempt.requestId !== requestId));
    setFailure((before) => (before?.requestId === requestId ? undefined : before));
    setTyped((now) => (cleanText(now) === sent ? '' : now));
  };

  // it was saved after all, and came with the changes of the chat
  const arrived = unsure.find(({ requestId }) => messages.some((message) => message.requestId === requestId));
  if (arrived && state === 'idle') forget(arrived);

  // says whether it was sent
  const send = async () => {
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
  };

  return { typed, setTyped, text, send, discard, state, waking, error: failure?.error };
}
