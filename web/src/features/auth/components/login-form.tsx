'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import type { TextKey } from '@/shared/lib/i18n';
import { useT } from '@/shared/lib/i18n/use-t';
import { openPage } from '@/shared/lib/open-page';
import { Button } from '@/shared/ui/button';
import { PasswordField } from '@/shared/ui/password-field';
import { TextField } from '@/shared/ui/text-field';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useLoginMutation } from '../api';
import { safeNext } from '../next-path';
import { loginSchema, type LoginValues } from '../schema';
import { useSendOnce } from '../use-send-once';
import { useWakeServer } from '../use-wake-server';
import { FormError } from './form-error';
import { OtherScreen } from './other-screen';

export function LoginForm({ next, passwordChanged }: { next?: string; passwordChanged?: boolean }) {
  const t = useT();
  const [login, { error, isLoading, isSuccess }] = useLoginMutation();
  const waking = useWakeServer(isLoading || isSuccess);
  const sendOnce = useSendOnce();
  const { register, handleSubmit, clearErrors, formState } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { login: '', password: '' },
    reValidateMode: 'onSubmit',
  });

  const send = (values: LoginValues) =>
    sendOnce(
      () => login(values),
      (result) => {
        if (result.error) return false;
        openPage(safeNext(next));
        return true;
      },
    );

  // a change of a field removes its error
  const field = (name: keyof LoginValues) => {
    const message = formState.errors[name]?.message as TextKey | undefined;
    return { ...register(name, { onChange: () => clearErrors(name) }), error: message && t(message) };
  };

  return (
    <>
      {passwordChanged && (
        <p role="status" className="text-center text-sm">
          {t('auth.passwordChanged')}
        </p>
      )}
      {/* "post": sent before the scripts load, it must not put the password into the address */}
      <form method="post" noValidate onSubmit={(event) => handleSubmit(send)(event)} className="flex flex-col gap-4">
        <TextField label={t('auth.loginField')} autoComplete="username" autoCapitalize="none" {...field('login')} />
        <PasswordField label={t('auth.password')} autoComplete="current-password" {...field('password')} />
        <FormError error={error} />
        {waking && <WakingMessage className="text-sm" />}
        <Button type="submit" disabled={isLoading || isSuccess}>
          {t('auth.login')}
        </Button>
      </form>
      <Link href="/reset" className="flex min-h-11 items-center justify-center text-sm font-semibold text-link">
        {t('auth.forgot')}
      </Link>
      <OtherScreen question={t('auth.noAccount')} action={t('auth.signUp')} path="/register" next={next} />
    </>
  );
}
