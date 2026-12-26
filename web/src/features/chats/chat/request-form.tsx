import { useT } from '@/shared/lib/i18n/use-t';
import { useWaking } from '@/shared/lib/use-waking';
import { errorData } from '@/shared/api/api-error';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useAnswerMessageRequestMutation, type Chat } from '../api';

type Props = {
  chat: Chat;
  // reads what the request has become
  onAnswered: () => Promise<unknown>;
  onDeclined: () => void;
};

// Stands in place of the field until the owner of a private account lets a stranger write (031).
export function RequestForm({ chat: { username, name }, onAnswered, onDeclined }: Props) {
  const t = useT();
  const [answer, { error, isLoading }] = useAnswerMessageRequestMutation();
  const waking = useWaking(isLoading);
  // answered in another tab: the chat itself shows how
  const isGone = errorData(error).code === 'not_found';

  const send = async (accept: boolean) => {
    const result = await answer({ username, accept });
    if (!result.error && !accept) return onDeclined();
    if (!result.error || errorData(result.error).code === 'not_found') await onAnswered();
  };

  return (
    <form
      className="flex shrink-0 flex-col items-center gap-3 border-t p-4 text-center text-sm"
      onSubmit={(event) => {
        event.preventDefault();
        void send(true);
      }}
    >
      <p className="wrap-anywhere text-muted-foreground">{t('chat.request', { name: name || username })}</p>
      {waking && <WakingMessage />}
      {!isGone && <ChangeError error={error} failed="error.save" />}
      <div className="flex flex-wrap justify-center gap-2">
        <Button type="submit" className="h-11 md:h-9" disabled={isLoading}>
          {t('chat.accept')}
        </Button>
        <Button variant="ghost" className="h-11 bg-muted md:h-9" disabled={isLoading} onClick={() => void send(false)}>
          {t('requests.decline')}
        </Button>
      </div>
    </form>
  );
}
