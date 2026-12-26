import { useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useAppDispatch } from '@/shared/store/hooks';
import { Button } from '@/shared/ui/button';
import { chatsApi, type VoiceInChat as VoiceData } from '../api';
import { VoiceBubble } from './voice-bubble';

type Props = { messageId: string; voice: VoiceData; own: boolean };

// The voice of a message. Its link works for 15 minutes: when it has expired, it asks for a new one, once.
export function VoiceInChat({ messageId, voice, own }: Props) {
  const t = useT();
  const dispatch = useAppDispatch();
  const [renewed, setRenewed] = useState<{ link: string; from: number }>();
  const [hasFailed, setHasFailed] = useState(false);

  const renew = async (from: number) => {
    const { data } = await dispatch(chatsApi.endpoints.getMessage.initiate(messageId, { forceRefetch: true, subscribe: false }));
    setHasFailed(!data?.voice);
    if (data?.voice) setRenewed({ link: data.voice.link, from });
  };

  if (hasFailed) {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl bg-muted px-4 py-6 text-center text-sm">
        <p>{t('chat.voiceFailed')}</p>
        <Button onClick={() => renew(0)}>{t('action.retry')}</Button>
      </div>
    );
  }

  return (
    <VoiceBubble
      // two links of the same second are equal
      key={renewed ? 'renewed' : 'first'}
      {...voice}
      link={renewed?.link ?? voice.link}
      own={own}
      goOnFrom={renewed?.from}
      onError={(at) => (renewed ? setHasFailed(true) : void renew(at))}
    />
  );
}
