import { useState } from 'react';
import { errorData } from '@/shared/api/api-error';
import { useChange } from '@/shared/api/use-change';
import { useSendChatVoiceMutation, useSendMessageMutation, type Message } from '../api';
import { useRecorder } from './use-recorder';

// Records a voice message and sends it. The recording stays until it is known that the server has saved it.
export function useSendVoice(username: string, messages: Message[], onSent: (message: Message) => void) {
  const { state: recording, ...recorder } = useRecorder();
  const [sendMessage] = useSendMessageMutation();
  const [sendChatVoice] = useSendChatVoiceMutation();
  const { run, cancel, state, waking } = useChange();
  const [error, setError] = useState<unknown>();
  const voice = recording.step === 'ready' ? recording.voice : undefined;

  const drop = () => {
    cancel();
    setError(undefined);
    recorder.drop();
  };

  // says whether it was sent
  const send = async () => {
    if (!voice) return false;
    const { requestId, bars } = voice;
    setError(undefined);
    // the file goes first, then the message with its id; a file the server already has is not sent again
    const result = await run(async () => {
      const file = voice.id ? { data: { id: voice.id } } : await sendChatVoice(voice.file);
      if (!file.data) return { error: file.error };
      recorder.setVoice({ ...voice, id: file.data.id });
      return sendMessage({ username, requestId, voice: file.data.id, bars });
    });
    if (!result) return false;
    if (result.data) {
      recorder.setVoice(undefined);
      onSent(result.data);
      return true;
    }
    // it waited too long and is deleted: the next try sends the file anew
    if (errorData(result.error).code === 'files_missing') recorder.setVoice({ ...voice, id: undefined });
    setError(result.error);
    return false;
  };

  // it was saved after all, and came with the changes of the chat
  if (voice && state === 'idle' && messages.some(({ requestId }) => requestId === voice.requestId)) {
    recorder.setVoice(undefined);
    setError(undefined);
  }

  return { recording, start: recorder.start, stop: recorder.stop, drop, send, state, waking, error };
}
