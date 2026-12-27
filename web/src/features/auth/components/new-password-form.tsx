'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { errorData } from '@/shared/api/api-error';
import type { TextKey } from '@/shared/lib/i18n';
import { useT } from '@/shared/lib/i18n/use-t';
import { openPage } from '@/shared/lib/open-page';
import { Button } from '@/shared/ui/button';
import { PasswordField } from '@/shared/ui/password-field';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useSetPasswordMutation } from '../api';
import { newPasswordSchema, type NewPasswordValues } from '../schema';
import { useSendOnce } from '../use-send-once';
import { useWakeServer } from '../use-wake-server';
import { FormError } from './form-error';

// Sets a new password by the link of a letter.
export function NewPasswordForm() {
  const t = useT();
  const [setPassword, { error, isLoading, isSuccess }] = useSetPasswordMutation();
  const waking = useWakeServer(isLoading || isSuccess, { open: true });
  const sendOnce = useSendOnce();
  const { register, handleSubmit, clearErrors, formState } = useForm<NewPasswordValues>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: '' },
    reValidateMode: 'onSubmit',
  });
  const message = formState.errors.password?.message as TextKey | undefined;

  const send = ({ password }: NewPasswordValues) =>
    sendOnce(
      // the secret stands after # in the address: the browser sends that part to nobody by itself
      () => setPassword({ token: window.location.hash.slice(1), password }),
      (result) => {
        if (result.error) return false;
        openPage('/login?changed=password');
        return true;
      },
    );

  return (
    <>
      <h2 className="text-center text-lg font-semibold">{t('auth.reset')}</h2>
      {/* "post": sent before the scripts load, it must not put the password into the address */}
      <form method="post" noValidate onSubmit={(event) => handleSubmit(send)(event)} className="flex flex-col gap-4">
        <PasswordField
          label={t('auth.newPassword')}
          autoComplete="new-password"
          {...register('password', { onChange: () => clearErrors('password') })}
          error={message && t(message)}
        />
        <FormError error={error} />
        {errorData(error).code === 'link_expired' && (
          <Link href="/reset" className="flex min-h-11 items-center justify-center text-sm font-semibold text-link">
            {t('auth.newLetter')}
          </Link>
        )}
        {waking && <WakingMessage className="text-sm" />}
        <Button type="submit" className="min-h-11" disabled={isLoading || isSuccess}>
          {t('auth.savePassword')}
        </Button>
      </form>
    </>
  );
}
