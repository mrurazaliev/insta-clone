'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { FormError } from '@/features/auth/components/form-error';
import { loginSchema, type LoginValues } from '@/features/auth/schema';
import { useSendOnce } from '@/features/auth/use-send-once';
import { errorData } from '@/shared/api/api-error';
import type { TextKey } from '@/shared/lib/i18n';
import { useT } from '@/shared/lib/i18n/use-t';
import { openPage } from '@/shared/lib/open-page';
import { Button } from '@/shared/ui/button';
import { PasswordField } from '@/shared/ui/password-field';
import { TextField } from '@/shared/ui/text-field';
import { useAddAccountMutation } from '../api';
import { tellTabs } from '../tabs';

// Login and password in the same window. A wrong password leaves the open account as it is.
export function AddAccountForm({ loginName, onBack, onSending }: { loginName?: string; onBack: () => void; onSending: (sending: boolean) => void }) {
  const t = useT();
  const [addAccount, { error, isLoading, isSuccess }] = useAddAccountMutation();
  const sendOnce = useSendOnce();
  const { register, handleSubmit, clearErrors, reset, formState } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { login: loginName ?? '', password: '' },
    reValidateMode: 'onSubmit',
  });

  useEffect(() => {
    reset({ login: loginName ?? '', password: '' });
  }, [loginName, reset]);

  const send = (values: LoginValues) => {
    onSending(true);
    return sendOnce(
      () => addAccount(values),
      (result) => {
        if (result.error) {
          onSending(false);
          return false;
        }
        tellTabs();
        openPage('/');
        return true;
      },
    );
  };

  const field = (name: keyof LoginValues) => {
    const message = formState.errors[name]?.message as TextKey | undefined;
    return { ...register(name, { onChange: () => clearErrors(name) }), error: message && t(message) };
  };

  const limited = errorData(error).code === 'too_many_accounts';

  return (
    <form method="post" noValidate onSubmit={(event) => handleSubmit(send)(event)} className="flex flex-col gap-3 px-2 pb-3">
      <h2 className="px-1 text-sm font-semibold">{t('accounts.add')}</h2>
      {loginName && <p className="px-1 text-sm">{t('accounts.again')}</p>}
      <TextField label={t('auth.loginField')} autoComplete="username" autoCapitalize="none" {...field('login')} />
      <PasswordField label={t('auth.password')} autoComplete="current-password" {...field('password')} />
      {limited ? (
        <p role="alert" className="text-center text-sm text-danger">
          {t('accounts.limit')}
        </p>
      ) : (
        <FormError error={error} />
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" className="min-h-11" disabled={isLoading || isSuccess} onClick={onBack}>
          {t('menu.back')}
        </Button>
        <Button type="submit" className="min-h-11" disabled={isLoading || isSuccess}>
          {t('auth.login')}
        </Button>
      </div>
    </form>
  );
}
