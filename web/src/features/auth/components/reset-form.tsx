'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import type { TextKey } from '@/shared/lib/i18n';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';
import { TextField } from '@/shared/ui/text-field';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useAskLetterMutation } from '../api';
import { resetSchema, type ResetValues } from '../schema';
import { useSendOnce } from '../use-send-once';
import { useWakeServer } from '../use-wake-server';
import { FormError } from './form-error';
import { OtherScreen } from './other-screen';

// Asks for a letter with a link to a new password. It never says whether there is such an account.
export function ResetForm() {
  const t = useT();
  const [askLetter, { error, isLoading, isSuccess }] = useAskLetterMutation();
  const waking = useWakeServer(isLoading, { open: true });
  const sendOnce = useSendOnce();
  const { register, handleSubmit, clearErrors, formState } = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { email: '' },
    reValidateMode: 'onSubmit',
  });
  const message = formState.errors.email?.message as TextKey | undefined;

  const send = (values: ResetValues) => sendOnce(() => askLetter(values), (result) => !result.error);

  return (
    <>
      <h2 className="text-center text-lg font-semibold">{t('auth.reset')}</h2>
      {isSuccess ? (
        <p role="status" className="text-center text-sm">
          {t('auth.letterSent')}
        </p>
      ) : (
        <form method="post" noValidate onSubmit={(event) => handleSubmit(send)(event)} className="flex flex-col gap-4">
          <TextField
            label={t('auth.email')}
            type="email"
            autoComplete="email"
            {...register('email', { onChange: () => clearErrors('email') })}
            error={message && t(message)}
          />
          <FormError error={error} />
          {waking && <WakingMessage className="text-sm" />}
          <Button type="submit" className="min-h-11" disabled={isLoading}>
            {t('auth.sendLetter')}
          </Button>
        </form>
      )}
      <OtherScreen question={t('auth.haveAccount')} action={t('auth.login')} path="/login" />
    </>
  );
}
