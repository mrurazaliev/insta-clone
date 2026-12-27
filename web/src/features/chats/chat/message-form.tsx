'use client';

import { Camera, Image as ImageIcon, Mic, Send } from 'lucide-react';
import { useId, useImperativeHandle, useRef } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { photoTypes } from '@/shared/lib/photo-file';
import { isTooLong } from '@/shared/lib/text-rules';
import { sendOnEnter } from '@/shared/lib/send-on-enter';
import { useLeaveQuestion } from '@/shared/lib/use-leave-question';
import { Button } from '@/shared/ui/button';
import { CameraButton } from '@/shared/ui/camera-button';
import { ChangeError } from '@/shared/ui/change-error';
import { Confirm } from '@/shared/ui/confirm';
import { EmojiPicker } from '@/features/posts/components/emoji-picker';
import { FilesButton } from '@/shared/ui/files-button';
import { WakingMessage } from '@/shared/ui/waking-message';
import type { Chat, Message } from '../api';
import { useSendVoice } from '../voice/use-send-voice';
import { VoiceForm } from '../voice/voice-form';
import { ChosenPhoto } from './chosen-photo';
import { useSendMessage } from './use-send-message';

// `leave` does what it is given, after a question when a text, a photo or a recording would be lost
export type LeaveHandle = { leave: (go: () => void) => void };

type Props = {
  chat: Chat;
  // the chat stands in a window, and whoever closes it calls `leave`; without it the form holds the page
  leaveRef?: React.Ref<LeaveHandle>;
  // it has just come in place of the buttons of a request, or the chat is empty
  takesFocus?: boolean;
  onSent: (message: Message) => void;
};

export function MessageForm({ chat, leaveRef, takesFocus, onSent }: Props) {
  const t = useT();
  const id = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  const { typed, setTyped, text, photo, choosePhoto, dropPhoto, refused, reading, send, discard, state, waking, error } = useSendMessage(
    chat.username,
    chat.messages,
    onSent,
  );
  const voice = useSendVoice(chat.username, chat.messages, onSent);
  const { step } = voice.recording;
  const hasVoice = step === 'recording' || step === 'ready';
  const { ask, isAsking, stay, leave } = useLeaveQuestion(!!text || !!photo || hasVoice, { holdsPage: !leaveRef });
  useImperativeHandle(leaveRef, () => ({ leave: ask }));
  const tooLong = isTooLong(typed);
  const isIdle = state === 'idle';
  const maySend = isIdle && !reading && !tooLong && (!!photo || !!text);

  const submit = async () => {
    if (hasVoice ? step === 'ready' && (await voice.send()) : maySend && (await send())) toField();
  };

  // the field comes back a moment after the recording has gone
  const toField = () => setTimeout(() => field.current?.focus());

  // a text can be added at once, or Enter sends the photo
  const choose = async (file: File) => {
    await choosePhoto(file);
    field.current?.focus();
  };

  // in the place where the person has stopped writing
  const insert = (emoji: string) => {
    const element = field.current!;
    element.setRangeText(emoji, element.selectionStart, element.selectionEnd, 'end');
    setTyped(element.value);
  };

  return (
    <form
      className="flex shrink-0 flex-col gap-2 p-3"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <ChangeError error={error ?? voice.error} failed="error.send" />
      {voice.recording.step === 'off' && voice.recording.problem && (
        <p role="alert" className="text-center text-sm text-danger">
          {t(`chat.${voice.recording.problem}`)}
        </p>
      )}
      {refused && (
        <p role="alert" className="text-center text-sm wrap-anywhere text-danger">
          {t(`create.${refused.reason}`, { file: refused.file })}
        </p>
      )}
      {(waking || voice.waking) && <WakingMessage className="text-sm" />}
      {photo && <ChosenPhoto preview={photo.preview} disabled={!isIdle} onRemove={dropPhoto} />}
      {hasVoice ? (
        <VoiceForm
          voice={voice}
          onDelete={() => {
            voice.drop();
            toField();
          }}
        />
      ) : (
        <div className="flex items-end gap-1 rounded-3xl border p-1 focus-within:ring-2 focus-within:ring-ring">
          <EmojiPicker label={t('chat.emoji')} disabled={!isIdle} onPick={insert} onClosed={() => field.current?.focus()} />
          <textarea
            ref={field}
            autoFocus={takesFocus}
            aria-label={t('chat.field')}
            placeholder={t('chat.field')}
            rows={1}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            onKeyDown={sendOnEnter}
            enterKeyHint="send"
            readOnly={!isIdle}
            aria-invalid={tooLong}
            aria-describedby={`${id}-error`}
            // up to five lines
            className="field-sizing-content max-h-34 min-w-0 flex-1 resize-none bg-transparent py-2 text-base outline-none placeholder:truncate placeholder:text-muted-foreground read-only:opacity-60"
          />
          <FilesButton
            accept={photoTypes}
            variant="ghost"
            size="icon"
            className="shrink-0 rounded-full"
            aria-label={t('chat.choosePhoto')}
            title={t('chat.choosePhoto')}
            onFiles={([file]) => file && void choose(file)}
            reading={reading}
            disabled={!isIdle || reading}
          >
            <ImageIcon aria-hidden className="size-5" />
          </FilesButton>
          {!text && !photo && (
            <CameraButton
              variant="ghost"
              size="icon"
              className="shrink-0 rounded-full"
              onFiles={([file]) => file && void choose(file)}
              disabled={!isIdle || reading}
            >
              <Camera aria-hidden className="size-5" />
            </CameraButton>
          )}
          {!text && !photo && (
            <Button
              variant="ghost"
              size="icon"
              className="shrink-0 rounded-full"
              aria-label={t('chat.record')}
              title={t('chat.record')}
              disabled={!isIdle || reading || step === 'asking'}
              onClick={voice.start}
            >
              <Mic aria-hidden className="size-5" />
            </Button>
          )}
          <Button
            type="submit"
            size="icon"
            className="shrink-0 rounded-full"
            aria-label={t('chat.send')}
            title={t('chat.send')}
            disabled={!maySend}
            aria-busy={!isIdle}
          >
            <Send aria-hidden className="size-5" />
          </Button>
        </div>
      )}
      {tooLong && (
        <p id={`${id}-error`} className="text-sm text-danger">
          {t('chat.long')}
        </p>
      )}
      {isAsking && (
        <Confirm
          question={t('post.discard')}
          action={t('action.discard')}
          locked={state === 'sending' || voice.state === 'sending'}
          onConfirm={() => {
            leave();
            discard();
            voice.drop();
          }}
          onCancel={stay}
        />
      )}
    </form>
  );
}
