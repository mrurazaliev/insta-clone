'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { errorData } from '@/shared/api/api-error';
import type { TextKey } from '@/shared/lib/i18n';
import { useT } from '@/shared/lib/i18n/use-t';
import { openPage } from '@/shared/lib/open-page';
import { useAppSelector } from '@/shared/store/hooks';
import { Button } from '@/shared/ui/button';
import { PasswordField } from '@/shared/ui/password-field';
import { TextField } from '@/shared/ui/text-field';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useRegisterMutation } from '../api';
import { safeNext } from '../next-path';
import { registerSchema, type RegisterValues } from '../schema';
import { useSendOnce } from '../use-send-once';
import { useWakeServer } from '../use-wake-server';
import { FormError } from './form-error';
import { OtherScreen } from './other-screen';

const takenText = { email: 'error.emailTaken', username: 'error.usernameTaken' } as const;

export function RegisterForm({ next }: { next?: string }) {
  const t = useT();
  const preferences = useAppSelector((state) => state.preferences);
  const [createAccount, { error, isLoading, isSuccess }] = useRegisterMutation();
  const waking = useWakeServer(isLoading || isSuccess);
  const sendOnce = useSendOnce();
  const { register, handleSubmit, setError, clearErrors, formState } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: '', username: '', password: '' },
    reValidateMode: 'onSubmit',
  });

  const send = (values: RegisterValues) =>
    sendOnce(
      () => createAccount({ ...values, ...preferences }),
      (result) => {
        if (result.error) {
          const taken = (errorData(result.error).fields ?? []) as (keyof typeof takenText)[];
          taken.forEach((field) => setError(field, { message: takenText[field] }));
          return false;
        }
        openPage(safeNext(next));
        return true;
      },
    );

  // a change of a field removes its error
  const field = (name: keyof RegisterValues) => {
    const message = formState.errors[name]?.message as TextKey | undefined;
    return { ...register(name, { onChange: () => clearErrors(name) }), error: message && t(message) };
  };

  return (
    <>
      {/* "post": sent before the scripts load, it must not put the password into the address */}
      <form method="post" noValidate onSubmit={(event) => handleSubmit(send)(event)} className="flex flex-col gap-4">
        <TextField label={t('auth.email')} type="email" autoComplete="email" {...field('email')} />
        <TextField label={t('auth.username')} autoComplete="username" autoCapitalize="none" {...field('username')} />
        <PasswordField label={t('auth.password')} autoComplete="new-password" {...field('password')} />
        <FormError error={error} />
        {waking && <WakingMessage className="text-sm" />}
        <Button type="submit" disabled={isLoading || isSuccess}>
          {t('auth.signUp')}
        </Button>
      </form>
      <OtherScreen question={t('auth.haveAccount')} action={t('auth.login')} path="/login" next={next} />
    </>
  );
}
