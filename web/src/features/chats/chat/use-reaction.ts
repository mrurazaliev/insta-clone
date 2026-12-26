import { useState } from 'react';
import { useGetAccountQuery } from '@/shared/api/account-api';
import { errorData } from '@/shared/api/api-error';
import { useChange } from '@/shared/api/use-change';
import { useReactMutation, type Chat, type Message } from '../api';
import { setReaction } from '../merge-changes';

export type ChangeChat = (how: (chat: Chat) => Chat) => void;

// One's own reaction to a message. It is shown at once, and an error brings the earlier one back.
export function useReaction({ id, reactions }: Message, changeChat: ChangeChat, onGone: (id: string) => void) {
  const me = useGetAccountQuery().data?.username ?? '';
  const [save] = useReactMutation();
  const { run, state, waking } = useChange();
  const [chosen, setChosen] = useState<{ emoji?: string }>();
  const [error, setError] = useState<unknown>();
  const saved = reactions.find(({ author }) => author === me)?.emoji;
  const mine = chosen ? chosen.emoji : saved;

  // the same emoji once more removes it
  const react = async (picked: string) => {
    const emoji = picked === mine ? undefined : picked;
    setError(undefined);
    setChosen({ emoji });
    const result = await run(() => save({ id, emoji }));
    setChosen(undefined);
    if (!result?.error) changeChat((chat) => setReaction(chat, id, me, emoji));
    else if (errorData(result.error).code === 'not_found') onGone(id);
    else setError(result.error);
  };

  return { mine, others: reactions.filter(({ author }) => author !== me), react, isIdle: state === 'idle', waking, error };
}
