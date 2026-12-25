import { useState } from 'react';
import { useChange } from '@/shared/api/use-change';
import { useCreateStoryMutation, useSendStoryPhotoMutation, type Story } from '../api';
import type { Draft } from './draft';

// Sends the draft: first the file, then the Story (ADR-0013).
export function usePublishStory({ chosen, mentions }: Draft, onPublished: () => void) {
  const [sendPhoto] = useSendStoryPhotoMutation();
  const [createStory] = useCreateStoryMutation();
  const { run, state } = useChange();
  // one for the whole window, so a repeated sending never makes a second Story
  const [requestId] = useState(() => crypto.randomUUID());

  const publish = async () => {
    if (!chosen) return;
    const result = await run<Story>(async () => {
      const { data: file, error } = await sendPhoto(chosen.file);
      return file ? createStory({ requestId, file: file.id, color: chosen.color, mentions }) : { error };
    });
    if (result?.data) onPublished();
  };

  return { publish, isSending: state !== 'idle' };
}
