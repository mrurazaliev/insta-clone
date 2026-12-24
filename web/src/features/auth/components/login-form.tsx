'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import type { TextKey } from '@/shared/lib/i18n';
import { useT } from '@/shared/lib/i18n/use-t';
import { openPage } from '@/shared/lib/open-page';
import { Button } from '@/shared/ui/button';
import { PasswordField } from '@/shared/ui/password-field';
import { TextField } from '@/shared/ui/text-field';
import { useLoginMutation } from '../api';
import { safeNext } from '../next-path';
import { loginSchema, type LoginValues } from '../schema';
import { useSendOnce } from '../use-send-once';
import { FormError } from './form-error';
import { OtherScreen } from './other-screen';

export function LoginForm({ next }: { next?: string }) {
  const t = useT();
  const [login, { error, isLoading, isSuccess }] = useLoginMutation();
  const sendOnce = useSendOnce();
  const { register, handleSubmit, clearErrors, formState } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { login: '', password: '' },
    reValidateMode: 'onSubmit',
  });

  const send = (values: LoginValues) =>
    sendOnce(async () => {
      const result = await login(values);
      if (result.error) return false;
      openPage(safeNext(next));
      return true;
    });

  // a change of a field removes its error
  const field = (name: keyof LoginValues) => {
    const message = formState.errors[name]?.message as TextKey | undefined;
    return { ...register(name, { onChange: () => clearErrors(name) }), error: message && t(message) };
  };

  return (
    <>
      {/* "post": sent before the scripts load, it must not put the password into the address */}
      <form method="post" noValidate onSubmit={(event) => handleSubmit(send)(event)} className="flex flex-col gap-4">
        <TextField label={t('auth.loginField')} autoComplete="username" autoCapitalize="none" {...field('login')} />
        <PasswordField label={t('auth.password')} autoComplete="current-password" {...field('password')} />
        <FormError error={error} />
        <Button type="submit" disabled={isLoading || isSuccess}>
          {t('auth.login')}
        </Button>
      </form>
      <OtherScreen question={t('auth.noAccount')} action={t('auth.signUp')} path="/register" next={next} />
    </>
  );
}
